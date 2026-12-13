import type { ReconciliationQueryDto, SettlementDetailDto, SettlementPageDto } from '../dto/settlement.dto.js';
import type { EcommerceStoreTransaction } from '../ecommerce-authority.service.js';
import { ecommerceDigest } from '../ecommerce-command.js';
import { ecommerceError } from '../ecommerce-errors.js';
import { scopedPage } from '../orders/order-read-page.js';
import type { Match } from './settlement-policy.js';
import type { StatementEntry } from './statement.js';

type Scope = EcommerceStoreTransaction;
export type ImportRow = {
  importId: string; version: string; status: string; connectionId: string; environment: string;
  createdAt: string; finishedAt: Date | null; windowFrom: Date | null; windowTo: Date | null;
  formatVersion: string; detectedVersion: string | null; counts: Record<string, number> | null;
  currencies: string[] | null; error: string | null;
};
export type CaseRow = {
  caseId: string; version: string; createdAt: string; caseKind: Match; status: string; orderNumber: string | null;
  importId: string; line: number | null; kind: string | null; expectedAmount: string | null; observedAmount: string | null;
  attempt: { id: string; state: string; capturedAt: string | null; amount: string | null; currency: string | null } | null;
  latestDecision: { decision: string; reason: string; observedAt: string; evidenceReference: string | null } | null;
};
const importColumns = `i.id AS "importId",i.version::text,i.status,i.connection_id AS "connectionId",i.environment,
  to_char(i.created_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS "createdAt",
  i.finished_at AS "finishedAt",i.window_from AS "windowFrom",i.window_to AS "windowTo",i.source,
  i.format_version AS "formatVersion",i.detected_version AS "detectedVersion",i.counts,i.currencies,i.error`;

function page(scope: Scope, query: ReconciliationQueryDto, resource: string) {
  const { cursor, limit, ...filters } = query;
  return scopedPage({ ...filters, cursor, limit },
    ecommerceDigest({ resource, businessId: scope.businessId, storeId: scope.store.id, filters }));
}

export async function listImports(scope: Scope, query: SettlementPageDto) {
  const { limit, after, encode } = page(scope, query, 'imports');
  const rows = await scope.manager.query<ImportRow[]>(`
    SELECT ${importColumns} FROM ecommerce_settlement_imports i
    WHERE i.business_id=$1 AND i.store_id=$2 AND ($3::uuid IS NULL OR i.connection_id=$3)
      AND ($4::timestamptz IS NULL OR (i.created_at,i.id)<($4,$5::uuid))
    ORDER BY i.created_at DESC,i.id DESC LIMIT $6`,
  [scope.businessId, scope.store.id, query.connectionId, after?.time, after?.id, limit + 1]);
  const last = rows[limit - 1];
  return { items: rows.slice(0, limit), nextCursor: rows.length > limit ? encode(last.createdAt, last.importId) : null };
}

export async function readImport(scope: Scope, importId: string, query: SettlementDetailDto) {
  const [header] = await scope.manager.query<ImportRow[]>(`
    SELECT ${importColumns},i.headers,i.file_hash AS "fileHash",i.file_bytes AS "fileBytes",i.expires_at AS "expiresAt"
    FROM ecommerce_settlement_imports i WHERE i.business_id=$1 AND i.store_id=$2 AND i.id=$3
      AND ($4::uuid IS NULL OR i.connection_id=$4)`, [scope.businessId, scope.store.id, importId, query.connectionId]);
  if (!header) throw ecommerceError(404, 'SETTLEMENT_NOT_FOUND', 'store_not_found');
  const { limit = 25, issuesOnly = false, cursor } = query;
  const encode = (line: number) => line + '_' + ecommerceDigest({ importId, issuesOnly, line });
  const start = cursor ? Number(cursor.split('_')[0]) : 0;
  if (cursor && (!Number.isSafeInteger(start) || start < 1 || start > 2001 || encode(start) !== cursor))
    throw ecommerceError(400, 'INVALID_INPUT', 'invalid_input');
  const rows = await scope.manager.query<(Partial<StatementEntry> &
    { line: number; matchKind: Match; error: string | null })[]>(`
    SELECT line,match_kind AS "matchKind",error,observed->>'batchId' AS "batchId",
      observed->>'entryKey' AS "entryKey",observed->>'kind' AS kind,observed->>'currency' AS currency,
      observed->>'amount' AS amount,observed->>'fee' AS fee,observed->>'withholding' AS withholding,
      observed->>'net' AS net,observed->>'occurredAt' AS "occurredAt",observed->>'postedAt' AS "postedAt"
    FROM ecommerce_settlement_rows WHERE import_id=$1 AND line>$2 AND (NOT $3::boolean OR match_kind<>'matched')
    ORDER BY line LIMIT $4`, [importId, start, issuesOnly, limit + 1]);
  return { ...header, items: rows.slice(0, limit), nextCursor: rows.length > limit ? encode(rows[limit - 1].line) : null };
}

export async function listCases(scope: Scope, query: ReconciliationQueryDto) {
  const { limit, after, encode } = page(scope, query, 'cases');
  const rows = await scope.manager.query<CaseRow[]>(`
    SELECT c.id AS "caseId",c.version::text,c.connection_id AS "connectionId",c.environment,c.status,
      c.case_kind AS "caseKind",c.import_id AS "importId",c.line,c.kind,o.order_number::text AS "orderNumber",
      c.expected_amount::text AS "expectedAmount",c.expected_currency AS "expectedCurrency",
      c.observed_amount::text AS "observedAmount",c.observed_currency AS "observedCurrency",
      c.last_observation AS "lastObservation",r.error,coalesce(r.observed->>'entryKey',e.entry_key) AS "entryKey",
      coalesce(r.observed->>'batchId',e.batch_id) AS "batchId",
      CASE WHEN a.id IS NOT NULL THEN jsonb_build_object('id',a.id,'state',a.status,
        'capturedAt',capture.recorded_at,'amount',capture.amount_minor::text,'currency',capture.currency) END AS attempt,
      CASE WHEN d.case_id IS NOT NULL THEN jsonb_build_object('decision',d.decision,'reason',d.reason,
        'evidenceReference',d.evidence_reference,'observedAt',d.observed_at) END AS "latestDecision",
      to_char(c.created_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS "createdAt"
    FROM ecommerce_reconciliation_cases c LEFT JOIN ecommerce_orders o ON o.id=c.order_id
    LEFT JOIN ecommerce_settlement_entries e ON e.id=c.entry_id
    LEFT JOIN ecommerce_settlement_rows r ON (r.import_id,r.line)=(c.import_id,c.line)
    LEFT JOIN ecommerce_payment_attempts a ON (a.business_id,a.store_id,a.order_id,a.connection_id,a.environment)
      =(c.business_id,c.store_id,c.order_id,c.connection_id,c.environment)
    LEFT JOIN ecommerce_fintoc_captures capture ON (capture.attempt_id,capture.connection_id,capture.environment)
      =(a.id,c.connection_id,c.environment)
    LEFT JOIN ecommerce_reconciliation_decisions d ON d.case_id=c.id AND d.version=c.version
    WHERE c.business_id=$1 AND c.store_id=$2 AND ($3::uuid IS NULL OR c.connection_id=$3)
      AND ($4::timestamptz IS NULL OR c.created_at >= $4) AND ($5::timestamptz IS NULL OR c.created_at < $5)
      AND ($6::text IS NULL OR c.case_kind=$6) AND ($7::text IS NULL OR c.status=$7)
      AND ($8::bigint IS NULL OR o.order_number=$8) AND ($9::uuid IS NULL OR c.import_id=$9)
      AND ($10::timestamptz IS NULL OR (c.created_at,c.id)<($10,$11::uuid))
      AND ($12::text IS NULL OR coalesce(r.observed->>'entryKey',e.entry_key)=$12)
      AND ($13::uuid IS NULL OR c.id=$13)
    ORDER BY c.created_at DESC,c.id DESC LIMIT $14`, [scope.businessId, scope.store.id, query.connectionId,
    query.from, query.to, query.caseKind, query.status, query.orderNumber, query.importId, after?.time, after?.id, query.entryKey, query.caseId, limit + 1]);
  const last = rows[limit - 1];
  return { items: rows.slice(0, limit), nextCursor: rows.length > limit ? encode(last.createdAt, last.caseId) : null };
}
