import type { EntityManager } from 'typeorm';
import type { BatchNet, LocalEffect } from './settlement-policy.js';

export interface AccountScope { businessId: string; storeId: string; connectionId: string; }
export const accountKeys = (scope: AccountScope) => [scope.businessId, scope.storeId, scope.connectionId];

// Local truth comes only from capture and refund journals, never the imported net.
const captures = `SELECT 'capture' AS kind,p.payment_id AS "providerId",a.order_id AS "orderId",
  p.amount_minor::text AS amount,p.currency,p.recorded_at,
  (d.status='review' OR a.conflict) AS review
  FROM ecommerce_fintoc_captures p JOIN ecommerce_payment_attempts a ON a.id=p.attempt_id
  JOIN ecommerce_fintoc_dispatches d ON d.attempt_id=p.attempt_id
  WHERE a.business_id=$1 AND a.store_id=$2 AND p.connection_id=$3 AND p.environment='lab'`;
const refunds = `SELECT 'refund' AS kind,r.provider_refund_id AS "providerId",l.order_id AS "orderId",
  l.amount::text AS amount,l.currency,l.recorded_at,false AS review
  FROM ecommerce_refund_ledger l JOIN ecommerce_refunds r ON r.id=l.refund_id
  WHERE l.business_id=$1 AND l.store_id=$2 AND r.connection_id=$3 AND r.environment='lab'`;

export async function lookupEffects(tx: EntityManager, scope: AccountScope, ids: string[]) {
  const rows = await tx.query<LocalEffect[]>(`
    ${captures} AND p.payment_id=ANY($4::text[])
    UNION ALL ${refunds} AND r.provider_refund_id=ANY($4::text[])`, [...accountKeys(scope), ids]);
  return new Map(rows.map(row => [row.kind + ':' + row.providerId, row]));
}

export async function missingEffects(tx: EntityManager, scope: AccountScope, from: string, to: string, max: number) {
  return tx.query<LocalEffect[]>(`
    SELECT x.* FROM (
      ${captures} AND p.recorded_at >= $4 AND p.recorded_at < $5
      UNION ALL ${refunds} AND l.recorded_at >= $4 AND l.recorded_at < $5
    ) x WHERE NOT EXISTS (
      SELECT FROM ecommerce_settlement_entries e WHERE e.business_id=$1 AND e.store_id=$2 AND e.connection_id=$3
        AND e.environment='lab' AND e.kind IN ('capture','refund') AND e.kind=x.kind AND e.provider_id=x."providerId"
    ) AND NOT EXISTS (
      SELECT FROM ecommerce_reconciliation_cases c WHERE c.business_id=$1 AND c.store_id=$2 AND c.connection_id=$3
        AND c.environment='lab' AND c.case_kind='unmatched_local' AND c.kind=x.kind AND c.provider_id=x."providerId"
    ) LIMIT $6`, [...accountKeys(scope), from, to, max + 1]);
}

export async function batchNets(tx: EntityManager, scope: AccountScope, batches: string[]) {
  const rows = await tx.query<(BatchNet & { batch: string })[]>(`
    SELECT batch_id AS batch,count(*)::int AS count,
      CASE WHEN bool_and(currency='CLP' AND net IS NOT NULL AND fee IS NOT NULL AND withholding IS NOT NULL
        AND net::numeric=(CASE WHEN kind IN ('refund','reversal') THEN -amount::numeric ELSE amount::numeric END)
          -fee-withholding) THEN sum(net)::text END AS net
    FROM ecommerce_settlement_entries WHERE business_id=$1 AND store_id=$2 AND connection_id=$3 AND environment='lab'
      AND kind<>'payout' AND batch_id=ANY($4::text[]) GROUP BY batch_id`, [...accountKeys(scope), batches]);
  return new Map(rows.map(row => [row.batch, row]));
}

export async function serializeAccount(tx: EntityManager, scope: AccountScope) {
  await tx.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))', ['settlements:' + accountKeys(scope).join(':')]);
}
