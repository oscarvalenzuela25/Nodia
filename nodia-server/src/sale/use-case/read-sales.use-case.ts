import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { DataSource, type EntityManager } from 'typeorm';
import { CheckModuleAccessUseCase } from '../../authorization/use-case/check-module-access.use-case.js';
import {
  SALE_PUBLIC_SELECT,
  SaleService,
  publicSale,
} from '../sale.service.js';
import { runSaleScope } from '../sale-authority.js';
import { normalizeSaleQuery, saleUuid } from '../policies/sale-policy.js';
import type {
  SaleActor,
  SaleListQuery,
  SaleView,
} from '../types/sale.types.js';

type SaleRepresentation = 'transaction' | 'payment_records';

function exact(value: unknown): string {
  if (typeof value !== 'string' || !/^(?:0|[1-9][0-9]*)$/.test(value))
    throw new InternalServerErrorException('business:sale_report_invalid');
  return value;
}
function count(value: string): number {
  const result = Number(value);
  if (!Number.isSafeInteger(result) || result < 0)
    throw new InternalServerErrorException('business:sale_report_invalid');
  return result;
}

@Injectable()
export class ReadSalesUseCase {
  constructor(
    private readonly source: DataSource,
    private readonly store: SaleService,
    private readonly modules: CheckModuleAccessUseCase,
  ) {}

  get(
    businessId: string,
    id: string,
    actor: SaleActor,
    manager?: EntityManager,
    representation: SaleRepresentation = 'transaction',
  ): Promise<SaleView> {
    saleUuid(id);
    return runSaleScope(
      this.source,
      this.modules,
      businessId,
      actor,
      (tx) =>
        representation === 'payment_records'
          ? this.store.loadPaymentRecord(tx, businessId, id)
          : this.store.load(tx, businessId, id),
      manager,
    );
  }
  async list(
    businessId: string,
    value: SaleListQuery,
    actor: SaleActor,
    manager?: EntityManager,
    representation: SaleRepresentation = 'transaction',
  ) {
    const query = normalizeSaleQuery(value);
    return runSaleScope(
      this.source,
      this.modules,
      businessId,
      actor,
      async (tx) => {
        const parameters: unknown[] = [businessId];
        const bind = (v: unknown) => {
          parameters.push(v);
          return `$${parameters.length}`;
        };
        const predicates = ['s.business_id=$1'];
        if (query.status !== undefined)
          predicates.push(`s.status=${bind(query.status)}`);
        else predicates.push("s.status<>'discarded'");
        if (query.from)
          predicates.push(
            `s.completed_at>=${bind(query.from)}::timestamptz AND s.completed_at<${bind(query.to_exclusive)}::timestamptz`,
          );
        const paymentRecords = representation === 'payment_records';
        const recordMethod = paymentRecords
          ? 'COALESCE(p.payment_method,s.payment_method)'
          : 's.payment_method';
        if (query.payment_method !== undefined) {
          const methods =
            query.payment_method === 'card'
              ? ['card', 'debit_card', 'credit_card']
              : [query.payment_method];
          predicates.push(`${recordMethod}=ANY(${bind(methods)}::varchar[])`);
        }
        if (query.search?.trim()) {
          const term = bind(
            `%${query.search.trim().replace(/[\\%_]/g, '\\$&')}%`,
          );
          const recordSearch = paymentRecords
            ? `p.id::text ILIKE ${term} ESCAPE '\\' OR `
            : '';
          predicates.push(`(s.id::text ILIKE ${term} ESCAPE '\\' OR ${recordSearch}EXISTS (
          SELECT 1 FROM sale_items search_item WHERE search_item.sale_id=s.id AND search_item.business_id=s.business_id
          AND (search_item.product_name_snapshot ILIKE ${term} ESCAPE '\\' OR
            search_item.product_code_snapshot ILIKE ${term} ESCAPE '\\' OR
            search_item.product_barcode_snapshot ILIKE ${term} ESCAPE '\\'))) `);
        }
        const limit = bind(query.limit),
          offset = bind((query.page - 1) * query.limit);
        const recordSource = paymentRecords
          ? `SELECT s.*,p.id AS record_id,p.payment_method AS record_method,
              COALESCE(p.amount,s.total_amount) AS record_amount
             FROM sales s LEFT JOIN sale_payments p ON p.business_id=s.business_id AND p.sale_id=s.id`
          : `SELECT s.*,NULL::uuid AS record_id,NULL::varchar AS record_method,s.total_amount AS record_amount FROM sales s`;
        // One snapshot serves rows and totals; only the bounded page projects item details.
        const rows: {
          total: string;
          total_amount: string;
          data: SaleView[];
        }[] = await tx.query(
          `WITH filtered AS MATERIALIZED (
        ${recordSource} WHERE ${predicates.join(' AND ')}
      )
      SELECT count(*)::text AS total,COALESCE(sum(record_amount),0)::text AS total_amount,
        COALESCE((
          SELECT jsonb_agg(to_jsonb(page)-'record_id' ORDER BY page.updated_at DESC,page.id DESC,page.record_id)
          FROM (
            SELECT ${SALE_PUBLIC_SELECT},s.record_id,CASE WHEN s.record_id IS NOT NULL THEN
              jsonb_build_object('id',s.record_id,'payment_method',s.record_method,'amount',s.record_amount::text)
            END AS record_payment FROM (
              SELECT * FROM filtered ORDER BY updated_at DESC,id DESC,record_id LIMIT ${limit} OFFSET ${offset}
            ) s
          ) page
        ),'[]'::jsonb) AS data
      FROM filtered`,
          parameters,
        );
        const total = count(exact(rows[0].total));
        return {
          data: rows[0].data.map(publicSale),
          meta: {
            total,
            total_amount: exact(rows[0].total_amount),
            total_items: total,
            page: query.page,
            limit: query.limit,
            total_pages: Math.ceil(total / query.limit),
          },
        };
      },
      manager,
    );
  }
  async receipt(
    businessId: string,
    key: string,
    actor: SaleActor,
    manager?: EntityManager,
  ) {
    saleUuid(key);
    return runSaleScope(
      this.source,
      this.modules,
      businessId,
      actor,
      async (tx) => {
        const rows: { result: SaleView | null; result_version: number }[] =
          await tx.query(
            'SELECT result,result_version FROM sale_mutation_requests WHERE business_id=$1 AND actor_id=$2 AND request_key=$3',
            [businessId, actor.userId, key],
          );
        return rows[0]?.result
          ? {
              status: 'completed' as const,
              sale: rows[0].result,
              result_version: rows[0].result_version,
            }
          : { status: 'unconfirmed' as const };
      },
      manager,
    );
  }
}
