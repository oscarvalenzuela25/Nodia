import type { EcommerceStoreTransaction } from '../ecommerce-authority.service.js';
import type { ResolveReconciliationDto, ResolutionReceiptDto } from '../dto/settlement.dto.js';
import { ecommerceError } from '../ecommerce-errors.js';
import { assertEcommerceVersion } from '../ecommerce-store-scope.js';
import { accountKeys, batchNets, lookupEffects, serializeAccount } from './settlement-effects.js';
import { compareMovement, comparePayout, type Match } from './settlement-policy.js';
import type { StatementEntry } from './statement.js';

type Case = {
  connectionId: string; version: string; status: string; caseKind: Match;
  entryId: string | null; kind: string | null; providerId: string | null;
};

export async function resolveCase(scope: EcommerceStoreTransaction, caseId: string,
  input: ResolveReconciliationDto): Promise<ResolutionReceiptDto> {
  const { manager: tx, businessId, store, actorId } = scope;
  const [item] = await tx.query<Case[]>(`
    SELECT connection_id AS "connectionId",version::text,status,case_kind AS "caseKind",
      entry_id AS "entryId",kind,provider_id AS "providerId" FROM ecommerce_reconciliation_cases
    WHERE business_id=$1 AND store_id=$2 AND id=$3 FOR UPDATE`, [businessId, store.id, caseId]);
  if (!item) throw ecommerceError(404, 'CASE_NOT_FOUND', 'store_not_found');
  assertEcommerceVersion(item.version, input.expectedVersion);
  if (item.status !== 'open') throw ecommerceError(409, 'CASE_CLOSED', 'case_closed');
  const account = { businessId, storeId: store.id, connectionId: item.connectionId };
  await serializeAccount(tx, account);
  const [entry] = await tx.query<(StatementEntry & { id: string })[]>(`
    SELECT id,kind,provider_id AS "providerId",batch_id AS "batchId",amount::text,currency,
      fee::text,withholding::text,net::text FROM ecommerce_settlement_entries
    WHERE business_id=$1 AND store_id=$2 AND connection_id=$3 AND environment='lab'
      AND (id=$4 OR ($5='unmatched_local' AND kind=$6 AND provider_id=$7)) FOR UPDATE`,
  [...accountKeys(account), item.entryId, item.caseKind, item.kind, item.providerId]);
  let observation = item.caseKind;
  let orderId: string | undefined;
  if (entry) {
    if (entry.kind === 'payout') {
      const totals = await batchNets(tx, account, [entry.batchId]);
      observation = comparePayout(entry, totals.get(entry.batchId));
    } else {
      const effects = await lookupEffects(tx, account, entry.providerId ? [entry.providerId] : []);
      const local = effects.get(entry.kind + ':' + entry.providerId);
      observation = compareMovement(entry, local);
      orderId = local?.orderId;
    }
  }
  const { decision, evidenceReference, reason } = input;
  if (decision === 'verified_match' && observation !== 'matched')
    throw ecommerceError(409, 'MATCH_NOT_VERIFIED', 'match_not_verified');
  if (decision === 'verified_match' && entry) {
    await tx.query(`UPDATE ecommerce_settlement_entries SET match_kind='matched',order_id=$2 WHERE id=$1`,
      [entry.id, orderId]);
  }
  // External closure documents an operator's evidence, never synthesizes a payment or changes a web order.
  const status = decision === 'reobserve' ? 'open' : 'resolved';
  const version = String(BigInt(item.version) + 1n);
  await tx.query(`UPDATE ecommerce_reconciliation_cases SET version=$2,status=$3,last_observation=$4,
    order_id=coalesce(order_id,$5),entry_id=coalesce(entry_id,$6) WHERE id=$1`,
  [caseId, version, status, observation, orderId, entry?.id]);
  await tx.query(`INSERT INTO ecommerce_reconciliation_decisions
    (case_id,version,actor_id,decision,observation,reason,evidence_reference) VALUES ($1,$2,$3,$4,$5,$6,$7)`,
  [caseId, version, actorId, decision, observation, reason, evidenceReference]);
  return { caseId, version, status };
}
