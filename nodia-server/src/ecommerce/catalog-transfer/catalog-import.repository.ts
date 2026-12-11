import { Injectable, NotFoundException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import type { EcommerceStoreTransaction } from '../ecommerce-authority.service.js';
import { ecommerceError } from '../ecommerce-errors.js';
import type { CatalogTransferGroupState, ListCatalogImportGroupsDto } from './catalog-transfer.dto.js';
import type { CatalogTransferFormat, TransferGroup, TransferIssue } from './transfer-format.js';

export type ImportState = 'validating' | 'review' | 'applying' | 'completed' | 'blocked_authority' | 'failed' | 'expired';

export interface JobScope {
  id: string;
  business_id: string;
  store_id: string;
}

export interface ImportJob extends JobScope {
  format: CatalogTransferFormat;
  source_account_key: string;
  source_object_key: string | null;
  source_sha256: string;
  source_bytes: number;
  review_version: string;
  review_digest: string | null;
  status: ImportState;
  actor_id: string;
  session_id: string;
  confirmation_id: string | null;
  confirmed_by: string | null;
  confirmed_session_id: string | null;
  warnings: TransferIssue[];
  failure_code: string | null;
  validation_attempts: number;
  created_at: Date;
  expires_at: Date;
  expired: boolean;
}

export interface ResolvedTransferSku {
  key: string;
  productId?: string;
  skuCode?: string;
  name?: string;
  version?: number;
  missing?: boolean;
}

export interface ImportProposal {
  group: TransferGroup;
  skus: ResolvedTransferSku[];
  existingListing?: { id: string; version: string };
}

export interface ImportGroupRow {
  group_key: string;
  source_lines: number[];
  state: CatalogTransferGroupState;
  proposal: ImportProposal;
  result: { listingId: string; version: string } | { code: string } | null;
}

const totals = `jsonb_build_object(
  'groups', count(*)::integer,
  'validGroups', count(*) FILTER (WHERE state='valid')::integer,
  'invalidGroups', count(*) FILTER (WHERE state='error')::integer,
  'selectedGroups', count(*) FILTER (WHERE state='selected')::integer,
  'committedGroups', count(*) FILTER (WHERE state='committed')::integer,
  'conflictGroups', count(*) FILTER (WHERE state='conflict')::integer
)`;

const summary = `i.id, i.format, i.source_account_key AS "sourceAccountKey", i.source_sha256 AS "sourceSha256",
  CASE WHEN i.expires_at<=clock_timestamp() AND i.status IN ('validating','review','applying','blocked_authority')
       THEN 'expired' ELSE i.status END AS state,
  i.review_version::text AS "reviewVersion", i.review_digest AS "reviewDigest", i.warnings,
  i.failure_code AS "failureCode", i.created_at AS "createdAt", i.expires_at AS "expiresAt",
  (SELECT ${totals} FROM ecommerce_catalog_import_groups g
   WHERE (g.business_id,g.store_id,g.import_id)=(i.business_id,i.store_id,i.id)) AS totals`;

export interface ImportSummary {
  id: string;
  format: CatalogTransferFormat;
  sourceAccountKey: string;
  sourceSha256: string;
  state: ImportState;
  reviewVersion: string;
  reviewDigest: string | null;
  warnings: TransferIssue[];
  failureCode: string | null;
  createdAt: Date;
  expiresAt: Date;
  totals: { groups: number; validGroups: number; invalidGroups: number; selectedGroups: number; committedGroups: number; conflictGroups: number };
}

function scopeKeys(scope: EcommerceStoreTransaction, importId: string): readonly string[] {
  return [scope.businessId, scope.store.id, importId];
}

@Injectable()
export class CatalogImportRepository {
  constructor(private readonly source: DataSource) {}

  async reserve(
    scope: EcommerceStoreTransaction,
    job: Pick<ImportJob, 'id' | 'format' | 'source_account_key' | 'source_object_key' | 'source_sha256' | 'source_bytes' | 'session_id'>,
  ) {
    await scope.manager.query(
      `INSERT INTO ecommerce_catalog_imports
        (business_id,store_id,id,format,source_account_key,source_object_key,source_sha256,source_bytes,
         status,actor_id,session_id,available_at,expires_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'validating',$9,$10,clock_timestamp()+interval '25 seconds',
         clock_timestamp()+interval '48 hours')`,
      [...scopeKeys(scope, job.id), job.format, job.source_account_key, job.source_object_key, job.source_sha256,
        job.source_bytes, scope.actorId, job.session_id],
    );
  }

  async require(scope: EcommerceStoreTransaction, id: string, lock = false): Promise<ImportJob> {
    const [current]: ImportJob[] = await scope.manager.query(
      `SELECT *,expires_at<=clock_timestamp() AS expired FROM ecommerce_catalog_imports
       WHERE (business_id,store_id,id)=($1,$2,$3) ${lock ? 'FOR UPDATE' : ''}`,
      scopeKeys(scope, id),
    );
    if (!current) throw new NotFoundException('business:resource_not_found');
    return current;
  }

  async detail(scope: EcommerceStoreTransaction, id: string): Promise<ImportSummary> {
    const [detail]: ImportSummary[] = await scope.manager.query(
      `SELECT ${summary} FROM ecommerce_catalog_imports i WHERE (i.business_id,i.store_id,i.id)=($1,$2,$3)`,
      scopeKeys(scope, id),
    );
    if (!detail) throw new NotFoundException('business:resource_not_found');
    return detail;
  }

  async recent(scope: EcommerceStoreTransaction): Promise<{ items: ImportSummary[] }> {
    const items: ImportSummary[] = await scope.manager.query(
      `SELECT ${summary} FROM ecommerce_catalog_imports i WHERE (i.business_id,i.store_id)=($1,$2)
       ORDER BY i.created_at DESC,i.id LIMIT 20`,
      [scope.businessId, scope.store.id],
    );
    return { items };
  }

  async groups(scope: EcommerceStoreTransaction, id: string, query: ListCatalogImportGroupsDto) {
    await this.require(scope, id);
    const limit = query.limit ?? 20;
    const rows: ImportGroupRow[] = await scope.manager.query(
      `SELECT group_key,source_lines,state,proposal,result FROM ecommerce_catalog_import_groups
       WHERE (business_id,store_id,import_id)=($1,$2,$3)
         AND ($4::varchar IS NULL OR state=$4)
         AND ($5::varchar IS NULL OR group_key>$5)
       ORDER BY group_key LIMIT $6`,
      [...scopeKeys(scope, id), query.state ?? null, query.cursor ?? null, limit + 1],
    );
    return {
      items: rows.slice(0, limit).map(row => {
        const { group, skus } = row.proposal;
        return {
          key: row.group_key, sourceLines: row.source_lines, state: row.state, slug: group.slug, title: group.title,
          skus: skus.map(({ key, productId, skuCode, name }, index) => ({
            key, productId, skuCode, name, options: group.variants[index]?.options ?? [],
          })),
          issues: row.result && 'code' in row.result ? [...group.issues, { code: row.result.code }] : group.issues,
          warnings: group.warnings, result: row.result && 'listingId' in row.result ? row.result : null,
        };
      }),
      nextCursor: rows.length > limit ? rows[limit - 1].group_key : null,
    };
  }

  async updateUploadReadiness(scope: EcommerceStoreTransaction, id: string): Promise<void> {
    await scope.manager.query(
      `UPDATE ecommerce_catalog_imports SET available_at=clock_timestamp()
       WHERE (business_id,store_id,id)=($1,$2,$3) AND status='validating'`,
      scopeKeys(scope, id),
    );
  }

  async saveReview(
    scope: EcommerceStoreTransaction, id: string, proposals: ImportProposal[], warnings: TransferIssue[], reviewDigest: string,
  ): Promise<void> {
    for (let offset = 0; offset < proposals.length; offset += 150) {
      const records = proposals.slice(offset, offset + 150).map(proposal => ({
        key: proposal.group.key,
        lines: proposal.group.lines,
        state: proposal.group.issues.length ? 'error' : 'valid',
        proposal,
      }));
      await scope.manager.query(
        `INSERT INTO ecommerce_catalog_import_groups
          (business_id,store_id,import_id,group_key,source_lines,state,proposal)
         SELECT $1,$2,$3,item.key,item.lines,item.state,item.proposal
         FROM jsonb_to_recordset($4::jsonb) AS item(key varchar,lines integer[],state varchar,proposal jsonb)`,
        [...scopeKeys(scope, id), JSON.stringify(records)],
      );
    }
    await scope.manager.query(
      `UPDATE ecommerce_catalog_imports SET status='review',review_digest=$4,warnings=$5::jsonb,failure_code=NULL
       WHERE (business_id,store_id,id)=($1,$2,$3)`,
      [...scopeKeys(scope, id), reviewDigest, JSON.stringify(warnings)],
    );
  }

  async selectGroups(
    scope: EcommerceStoreTransaction, id: string, keys: readonly string[], confirmationId: string, sessionId: string,
  ): Promise<void> {
    const selected: { group_key: string }[] = await scope.manager.query(
      `SELECT group_key FROM ecommerce_catalog_import_groups
       WHERE (business_id,store_id,import_id)=($1,$2,$3) AND group_key=ANY($4::varchar[])
         AND state IN ('valid','selected')
       FOR UPDATE`,
      [...scopeKeys(scope, id), keys],
    );
    if (selected.length !== keys.length) {
      throw ecommerceError(409, 'IMPORT_GROUP_NOT_SELECTABLE', 'import_group_not_selectable');
    }
    await scope.manager.query(
      `UPDATE ecommerce_catalog_import_groups SET state=CASE WHEN group_key=ANY($4::varchar[]) THEN 'selected' ELSE 'valid' END
       WHERE (business_id,store_id,import_id)=($1,$2,$3) AND (state='selected' OR group_key=ANY($4::varchar[]))`,
      [...scopeKeys(scope, id), keys],
    );
    await scope.manager.query(
      `UPDATE ecommerce_catalog_imports SET status='applying',confirmation_id=$4,confirmed_by=$5,confirmed_session_id=$6,
         available_at=clock_timestamp(),failure_code=NULL
       WHERE (business_id,store_id,id)=($1,$2,$3)`,
      [...scopeKeys(scope, id), confirmationId, scope.actorId, sessionId],
    );
  }

  async nextGroup(scope: EcommerceStoreTransaction, id: string): Promise<ImportGroupRow | undefined> {
    const [group]: ImportGroupRow[] = await scope.manager.query(
      `SELECT group_key,source_lines,state,proposal,result FROM ecommerce_catalog_import_groups
       WHERE (business_id,store_id,import_id)=($1,$2,$3) AND state='selected'
       ORDER BY group_key LIMIT 1 FOR UPDATE`,
      scopeKeys(scope, id),
    );
    return group;
  }

  async finishGroup(
    scope: EcommerceStoreTransaction, id: string, groupKey: string, result: NonNullable<ImportGroupRow['result']>,
  ): Promise<void> {
    await scope.manager.query(
      `UPDATE ecommerce_catalog_import_groups SET state=$5,listing_id=$6,result=$7::jsonb
       WHERE (business_id,store_id,import_id,group_key)=($1,$2,$3,$4) AND state='selected'`,
      [...scopeKeys(scope, id), groupKey, 'code' in result ? 'conflict' : 'committed',
        'listingId' in result ? result.listingId : null, JSON.stringify(result)],
    );
  }

  async finishBatch(scope: EcommerceStoreTransaction, id: string): Promise<void> {
    await scope.manager.query(
      `UPDATE ecommerce_catalog_imports i
       SET available_at=clock_timestamp(),
         status=CASE WHEN EXISTS (
           SELECT 1 FROM ecommerce_catalog_import_groups g WHERE (g.business_id,g.store_id,g.import_id)=($1,$2,$3)
             AND g.state='selected'
         ) THEN 'applying' ELSE 'completed' END
       WHERE (i.business_id,i.store_id,i.id)=($1,$2,$3) AND i.status='applying'`,
      scopeKeys(scope, id),
    );
  }

  async claimJob(): Promise<ImportJob | undefined> {
    const [job]: ImportJob[] = await this.source.query(
      `WITH next AS (
        SELECT id FROM ecommerce_catalog_imports
        WHERE status IN ('validating','applying') AND expires_at>clock_timestamp() AND available_at<=clock_timestamp()
        ORDER BY available_at,id LIMIT 1 FOR UPDATE SKIP LOCKED
      ), claimed AS (
        UPDATE ecommerce_catalog_imports i SET
          available_at=clock_timestamp()+interval '90 seconds',
          validation_attempts=validation_attempts + CASE WHEN status='validating' THEN 1 ELSE 0 END
        FROM next WHERE i.id=next.id RETURNING i.*
      ) SELECT * FROM claimed`,
    );
    return job;
  }

  async failJob(job: ImportJob, code: string, retryable: boolean): Promise<void> {
    const status = retryable && job.validation_attempts < 5 ? 'validating' : 'failed';
    await this.source.query(
      `UPDATE ecommerce_catalog_imports SET status=$4,failure_code=$5,available_at=clock_timestamp()+interval '25 seconds'
       WHERE (id,business_id,store_id)=($1,$2,$3) AND status='validating' AND validation_attempts=$6`,
      [job.id, job.business_id, job.store_id, status, code, job.validation_attempts],
    );
  }

  async blockJob(job: ImportJob, code: string): Promise<void> {
    await this.source.query(
      `UPDATE ecommerce_catalog_imports SET status='blocked_authority',failure_code=$4
       WHERE (id,business_id,store_id)=($1,$2,$3) AND status=$5
         AND confirmation_id IS NOT DISTINCT FROM $6::uuid
         AND validation_attempts=$7`,
      [job.id, job.business_id, job.store_id, code, job.status, job.confirmation_id, job.validation_attempts],
    );
  }

  async claimCleanup(): Promise<(JobScope & { source_object_key: string }) | undefined> {
    const [item]: (JobScope & { source_object_key: string })[] = await this.source.query(
      `WITH next AS (
        SELECT id FROM ecommerce_catalog_imports WHERE source_object_key IS NOT NULL
          AND expires_at<=clock_timestamp() AND available_at<=clock_timestamp()
        ORDER BY expires_at,id LIMIT 1 FOR UPDATE SKIP LOCKED
      ), claimed AS (
        UPDATE ecommerce_catalog_imports i SET available_at=clock_timestamp()+interval '90 seconds',
          status=CASE WHEN status IN ('validating','review','applying','blocked_authority') THEN 'expired' ELSE status END
        FROM next WHERE i.id=next.id RETURNING i.id,i.business_id,i.store_id,i.source_object_key
      ) SELECT * FROM claimed`,
    );
    return item;
  }

  async acknowledgeCleanup(job: JobScope & { source_object_key: string }): Promise<void> {
    await this.source.query(
      `UPDATE ecommerce_catalog_imports SET source_object_key=NULL
       WHERE (id,business_id,store_id)=($1,$2,$3) AND source_object_key=$4 AND expires_at<=clock_timestamp()`,
      [job.id, job.business_id, job.store_id, job.source_object_key],
    );
  }
}
