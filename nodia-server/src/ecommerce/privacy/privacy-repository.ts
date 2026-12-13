import type {
  OpenPrivacyRequestDto, PrivacyDetailDto, PrivacyEventDto, PrivacyListDto, PrivacyPageQueryDto, PrivacyReceiptDto,
  PrivacySummaryDto, TransitionPrivacyRequestDto,
} from '../dto/privacy.dto.js';
import { writeEcommerceAudit } from '../ecommerce-audit.js';
import type { EcommerceStoreTransaction } from '../ecommerce-authority.service.js';
import { ecommerceDigest } from '../ecommerce-command.js';
import { ecommerceError } from '../ecommerce-errors.js';
import { assertEcommerceVersion } from '../ecommerce-store-scope.js';
import { scopedPage } from '../orders/order-read-page.js';
import { applyPrivacyTransition, privacyAction } from './privacy-policy.js';

const receiptColumns = `business_id AS "businessId",store_id AS "storeId",id AS "requestId",version,state`;
const summaryColumns = `${receiptColumns},kind,decision,responsible_id AS "responsibleId",
  to_char(recorded_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS "recordedAt",
  due_at AS "dueAt"`;

export async function listPrivacyRequests(scope: EcommerceStoreTransaction, query: PrivacyPageQueryDto,
  enabled: boolean): Promise<PrivacyListDto> {
  const { manager, businessId, store: { id: storeId } } = scope;
  const { kind, state } = query;
  const { after, limit, encode } = scopedPage(query, ecommerceDigest({ businessId, storeId, kind, state, view: 'privacy' }));
  const values: unknown[] = [businessId, storeId];
  const predicate = ['business_id=$1', 'store_id=$2'];
  if (kind) predicate.push('kind=$' + values.push(kind));
  if (state) predicate.push('state=$' + values.push(state));
  if (after) {
    const time = values.push(after.time);
    const id = values.push(after.id);
    predicate.push(`(recorded_at,id)<($${time}::timestamptz,$${id}::uuid)`);
  }
  const rows = await manager.query<PrivacySummaryDto[]>(`
    SELECT ${summaryColumns} FROM ecommerce_privacy_requests
    WHERE ${predicate.join(' AND ')}
    ORDER BY recorded_at DESC,id DESC LIMIT $${values.push(limit + 1)}`, values);
  const last = rows[limit - 1];
  return { enabled, items: rows.slice(0, limit), nextCursor: rows.length > limit ? encode(last.recordedAt, last.requestId) : null };
}

async function demandPrivacyRequest(scope: EcommerceStoreTransaction, requestId: string, lock = false) {
  const [row] = await scope.manager.query<(PrivacySummaryDto & { subjectReference: string })[]>(`
    SELECT ${summaryColumns},subject_reference AS "subjectReference" FROM ecommerce_privacy_requests
    WHERE business_id=$1 AND store_id=$2 AND id=$3${lock ? ' FOR UPDATE' : ''}`,
    [scope.businessId, scope.store.id, requestId]);
  if (!row) throw ecommerceError(404, 'PRIVACY_REQUEST_NOT_FOUND', 'privacy_request_not_found');
  return row;
}

export async function readPrivacyRequest(scope: EcommerceStoreTransaction, requestId: string,
  enabled: boolean): Promise<PrivacyDetailDto> {
  const row = await demandPrivacyRequest(scope, requestId);
  const history = await scope.manager.query<PrivacyEventDto[]>(`
    SELECT version,action,reason,method,decision,evidence_reference AS "evidenceReference",
      actor_id AS "actorId",occurred_at AS "occurredAt" FROM ecommerce_privacy_request_events
    WHERE business_id=$1 AND store_id=$2 AND request_id=$3 ORDER BY version`,
    [scope.businessId, scope.store.id, requestId]);
  return { ...row, nextAction: enabled ? privacyAction(row.state, row.decision) : null, history, artifact: null };
}

async function recordPrivacyEvent(scope: EcommerceStoreTransaction, result: PrivacyReceiptDto,
  input?: TransitionPrivacyRequestDto) {
  const { manager, actorId } = scope;
  const { businessId, storeId, requestId, version, state } = result;
  const action = input?.action ?? 'register';
  await manager.query(`
    INSERT INTO ecommerce_privacy_request_events(business_id,store_id,request_id,version,actor_id,
      action,reason,method,decision,evidence_reference)
    VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
    [businessId,storeId,requestId,version,actorId,action,input?.reason,input?.method,input?.decision,input?.evidenceReference]);
  await writeEcommerceAudit(manager, { businessId, storeId, actorId, action: 'privacy_' + action,
    resourceType: 'privacy_request', resourceId: requestId, version, changes: { state, ...(input && { reason: input.reason }) } });
}

export async function openPrivacyRequest(scope: EcommerceStoreTransaction, input: OpenPrivacyRequestDto): Promise<PrivacyReceiptDto> {
  const { manager, businessId, store: { id: storeId }, actorId } = scope;
  const [result] = await manager.query<PrivacyReceiptDto[]>(`
    INSERT INTO ecommerce_privacy_requests(business_id,store_id,subject_reference,kind,due_at,responsible_id)
    VALUES ($1,$2,$3,$4,$5,$6)
    ON CONFLICT (business_id,store_id,subject_reference) DO NOTHING RETURNING ${receiptColumns}`,
    [businessId, storeId, input.subjectReference, input.kind, input.dueAt, actorId]);
  if (!result) throw ecommerceError(409, 'PRIVACY_REFERENCE_EXISTS', 'privacy_reference_exists');
  await recordPrivacyEvent(scope, result);
  return result;
}

export async function transitionPrivacyRequest(scope: EcommerceStoreTransaction, requestId: string,
  input: TransitionPrivacyRequestDto): Promise<PrivacyReceiptDto> {
  const row = await demandPrivacyRequest(scope, requestId, true);
  assertEcommerceVersion(row.version, input.expectedVersion);
  const { state, decision } = applyPrivacyTransition(row, input);
  const [result] = await scope.manager.query<PrivacyReceiptDto[]>(`
    WITH saved AS (
      UPDATE ecommerce_privacy_requests SET state=$4,decision=$5,version=version+1
      WHERE business_id=$1 AND store_id=$2 AND id=$3 RETURNING ${receiptColumns}
    ) SELECT * FROM saved`, [scope.businessId, scope.store.id, requestId, state, decision]);
  await recordPrivacyEvent(scope, result, input);
  return result;
}
