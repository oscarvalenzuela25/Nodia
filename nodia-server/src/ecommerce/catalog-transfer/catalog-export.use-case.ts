import { Injectable } from '@nestjs/common';
import type { ActorReference } from '../../authorization/authority-transaction.js';
import { EcommerceAuthority, type EcommerceStoreTransaction } from '../ecommerce-authority.service.js';
import { ecommerceError } from '../ecommerce-errors.js';
import { assertEcommerceStoreConfigured } from '../ecommerce-store-scope.js';
import { CatalogImportRepository, type ImportProposal } from './catalog-import.repository.js';
import { catalogCellEncoding, serializeCatalogCell } from './catalog-csv.js';
import type { ExportCatalogDto } from './catalog-transfer.dto.js';
import {
  type CatalogExportListing, type CatalogExportVariant, catalogTransferHeader, catalogTransferLimits,
  serializeCatalogTransferRow,
} from './transfer-format.js';

const maxListingsPerExport = 100;
const productColumns = ['code', 'name', 'barcode', 'cost_price', 'cost_price_tax', 'sale_price', 'track_stock', 'cell_encoding'];
const timestamp = () => new Date().toISOString();

interface ExportListingRow extends CatalogExportListing {
  variants: CatalogExportVariant[];
}

function appendGroup(lines: string[], group: readonly string[], bytes: number): number | null {
  if (lines.length - 1 + group.length > catalogTransferLimits.maxRows) return null;
  const groupBytes = group.reduce((total, line) => total + Buffer.byteLength(line) + 1, 0);
  if (bytes + groupBytes > catalogTransferLimits.maxBytes) return null;
  lines.push(...group);
  return bytes + groupBytes;
}

function exportRows(rows: ExportListingRow[], exportedAt: string) {
  const lines = [catalogTransferHeader];
  let bytes = Buffer.byteLength(lines[0]) + 1;
  let lastListing: string | null = null;
  let nextListing: string | null = null;
  for (const [index, group] of rows.entries()) {
    const nextBytes = index < maxListingsPerExport
      ? appendGroup(lines, group.variants.map(variant => serializeCatalogTransferRow(group, variant)), bytes)
      : null;
    if (nextBytes === null) {
      if (!lastListing) throw ecommerceError(413, 'IMPORT_FILE_TOO_LARGE', 'import_file_too_large');
      nextListing = lastListing;
      break;
    }
    bytes = nextBytes;
    lastListing = group.key;
  }
  return { lines, exportedAt, nextListing, filename: `nodia-catalog-${exportedAt.slice(0, 10)}.csv` };
}

function nativeClp(amount: string | undefined, step = 1): string {
  const match = amount?.match(/^([0-9]+)(?:[.]0+)?$/);
  if (!match) return '';
  const value = BigInt(match[1]);
  return value <= 2147483647n && value % BigInt(step) === 0n ? value.toString() : '';
}

function productTemplate(proposals: ImportProposal[], existingCodes: Set<string>, exportedAt: string) {
  const missingItems = new Map<string, (string | boolean)[]>();
  const repeated = new Set<string>();
  for (const { group, skus } of proposals) {
    for (const [index, variant] of group.variants.entries()) {
      const sku = skus[index];
      if (!sku?.missing || !variant.skuCode || existingCodes.has(variant.skuCode) || variant.productId || !group.title) continue;
      const code = variant.skuCode;
      if (missingItems.has(code)) repeated.add(code);
      const labels = variant.options.map(option => option.value).join(' / ');
      const name = [...(labels ? `${group.title} — ${labels}` : group.title)].slice(0, 255).join('');
      const { barcode, cost, price } = variant.commercial ?? {};
      // Tax-inclusive cost is unknown. Products requires the operator to supply it before its own confirmation.
      const transfersMoney = group.sourceCurrency === 'CLP' && group.currency === 'CLP';
      missingItems.set(code, [
        code, name, barcode ?? '', transfersMoney ? nativeClp(cost) : '', '',
        transfersMoney ? nativeClp(price, 10) : '', false, catalogCellEncoding,
      ]);
    }
  }
  const rows = [...missingItems].filter(([code]) => !repeated.has(code)).map(([, row]) => row.map(serializeCatalogCell).join(','));
  const lines = [productColumns.join(',')];
  if (appendGroup(lines, rows, Buffer.byteLength(lines[0]) + 1) === null) {
    throw ecommerceError(413, 'IMPORT_FILE_TOO_LARGE', 'import_file_too_large');
  }
  return { lines, exportedAt, nextListing: null, filename: `nodia-productos-${exportedAt.slice(0, 10)}.csv` };
}

@Injectable()
export class CatalogExportUseCase {
  constructor(
    private readonly authority: EcommerceAuthority,
    private readonly imports: CatalogImportRepository,
  ) {}

  catalog(actor: ActorReference, storeId: string, query: ExportCatalogDto) {
    return this.authority.readStore(actor, query.businessId, storeId, 'catalog:write', async scope => {
      assertEcommerceStoreConfigured(scope.store);
      const currency = scope.store.base_currency;
      if (!currency) throw ecommerceError(409, 'STORE_NOT_CONFIGURED', 'store_not_configured');
      const rows = await this.readCatalog(scope, query.afterListingId, currency);
      return exportRows(rows, timestamp());
    });
  }

  products(actor: ActorReference, businessId: string, storeId: string, importId: string) {
    return this.authority.readStore(actor, businessId, storeId, 'catalog:write', async scope => {
      const job = await this.imports.require(scope, importId);
      if (job.format !== 'shopify_products_v1' || !job.review_digest) {
        throw ecommerceError(409, 'IMPORT_NOT_READY', 'import_not_ready');
      }
      const groups: { proposal: ImportProposal }[] = await scope.manager.query(
        `SELECT proposal FROM ecommerce_catalog_import_groups
         WHERE (business_id,store_id,import_id)=($1,$2,$3) AND state='error'
         ORDER BY group_key`,
        [scope.businessId, scope.store.id, importId],
      );
      const proposals = groups.map(group => group.proposal);
      const candidateCodes = [...new Set(proposals.flatMap(({ skus }) =>
        skus.flatMap(sku => sku.missing && sku.skuCode ? [sku.skuCode] : [])))];
      const existing: { code: string }[] = await scope.manager.query(
        'SELECT DISTINCT code FROM products WHERE business_id=$1 AND code=ANY($2::varchar[])',
        [scope.businessId, candidateCodes],
      );
      return productTemplate(proposals, new Set(existing.map(item => item.code)), timestamp());
    });
  }

  private readCatalog(scope: EcommerceStoreTransaction, cursor: string | undefined, currency: string): Promise<ExportListingRow[]> {
    return scope.manager.query(
      `WITH selected AS (
        SELECT l.* FROM ecommerce_listings l
        WHERE (l.business_id,l.store_id)=($1,$2) AND l.archived_at IS NULL AND ($3::uuid IS NULL OR l.id>$3)
          AND EXISTS (
            SELECT 1 FROM ecommerce_variants v
            WHERE (v.business_id,v.store_id,v.listing_id)=(l.business_id,l.store_id,l.id) AND v.archived_at IS NULL
          )
        ORDER BY l.id LIMIT $4
      )
      SELECT l.id AS key,l.slug,l.title,$5::varchar AS currency,l.summary,l.description_markdown AS "descriptionMarkdown",
        l.seo_title AS "seoTitle",l.seo_description AS "seoDescription",l.version::text AS "listingVersion",
        COALESCE((
          SELECT jsonb_agg('nodia-media:' || p.media_id::text ORDER BY p.position)
          FROM ecommerce_listing_media_positions p
          WHERE (p.business_id,p.store_id,p.listing_id)=(l.business_id,l.store_id,l.id)
        ),'[]'::jsonb) AS "mediaRefs",
        (
          SELECT jsonb_agg(jsonb_build_object(
            'key',v.id,'productId',v.product_id::text,'skuCode',sku.code,'active',v.is_active,
            'weightGrams',v.weight_grams,'lengthMm',v.length_mm,'widthMm',v.width_mm,'heightMm',v.height_mm,
            'options',COALESCE((
              SELECT jsonb_agg(jsonb_build_object('name',o.name,'value',value.label) ORDER BY o.position)
              FROM ecommerce_variant_values selection
              JOIN ecommerce_listing_options o
                ON (o.business_id,o.store_id,o.listing_id,o.id) =
                   (selection.business_id,selection.store_id,selection.listing_id,selection.option_id)
              JOIN ecommerce_option_values value
                ON (value.business_id,value.store_id,value.listing_id,value.option_id,value.id) =
                   (selection.business_id,selection.store_id,selection.listing_id,selection.option_id,selection.option_value_id)
              WHERE (selection.business_id,selection.store_id,selection.listing_id,selection.variant_id) =
                    (v.business_id,v.store_id,v.listing_id,v.id)
            ),'[]'::jsonb)
          ) ORDER BY v.position,v.id)
          FROM ecommerce_variants v JOIN products sku ON (sku.business_id,sku.id)=(v.business_id,v.product_id)
          WHERE (v.business_id,v.store_id,v.listing_id)=(l.business_id,l.store_id,l.id) AND v.archived_at IS NULL
        ) AS variants
      FROM selected l ORDER BY l.id`,
      [scope.businessId, scope.store.id, cursor ?? null, maxListingsPerExport + 1, currency],
    );
  }
}
