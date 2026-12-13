import { randomUUID } from 'node:crypto';
import type { EntityManager } from 'typeorm';
import { accountKeys, type AccountScope, batchNets, lookupEffects, missingEffects } from './settlement-effects.js';
import { type Match, type LocalEffect, compareMovement, comparePayout } from './settlement-policy.js';
import { type StatementEntry, type StatementRow, statementLimits } from './statement.js';

type Candidate = {
  id: string; line: number; fingerprint: string; entry: StatementEntry | null;
  error: string | null; match: Match; local?: LocalEffect;
};
export class WindowTooLarge extends Error {}

// Caller holds a fenced import and serializes this account. One bounded transaction
// makes every new fact, issue and line receipt visible at the same commit.
export async function applyStatement(tx: EntityManager, scope: AccountScope & { id: string },
  statement: { windowFrom: string; windowTo: string; rows: StatementRow[] }) {
  const { rows, windowFrom, windowTo } = statement;
  const ids = [...accountKeys(scope), scope.id];
  const effects = await lookupEffects(tx, scope, rows.flatMap(r => r.entry?.providerId ? [r.entry.providerId] : []));
  const candidates = rows.map<Candidate>(row => {
    const { entry } = row;
    const local = entry ? effects.get(entry.kind + ':' + entry.providerId) : undefined;
    return { ...row, id: randomUUID(), local, error: local?.review ? 'PAYMENT_REVIEW' : row.error,
      match: entry ? compareMovement(entry, local) : 'unverified' };
  });
  const inserted = await tx.query<{ id: string }[]>(`
    INSERT INTO ecommerce_settlement_entries
      (business_id,store_id,connection_id,import_id,id,fingerprint,entry_key,batch_id,kind,provider_id,
       currency,amount,fee,withholding,net,occurred_at,posted_at,order_id,match_kind)
    SELECT $1,$2,$3,$4,x.id,x.fingerprint,x.entry->>'entryKey',x.entry->>'batchId',x.entry->>'kind',
      x.entry->>'providerId',x.entry->>'currency',(x.entry->>'amount')::bigint,(x.entry->>'fee')::bigint,
      (x.entry->>'withholding')::bigint,(x.entry->>'net')::bigint,(x.entry->>'occurredAt')::timestamptz,
      (x.entry->>'postedAt')::timestamptz,(x.local->>'orderId')::uuid,x.match
    FROM jsonb_to_recordset($5) x(id uuid,fingerprint text,entry jsonb,local jsonb,match text,line int)
    WHERE x.entry IS NOT NULL ORDER BY x.line ON CONFLICT DO NOTHING RETURNING id`,
  [...ids, JSON.stringify(candidates)]);
  const accepted = new Set(inserted.map(row => row.id));
  const payouts = candidates.filter(row => row.entry?.kind === 'payout' && accepted.has(row.id));
  // A later file can add movements to a batch whose payout already balanced.
  // Invalidate that comparison without altering the original line receipt.
  const batches = [...new Set(candidates.flatMap(r => r.entry && accepted.has(r.id) ? [r.entry.batchId] : []))];
  const prior = await tx.query<{ id: string; batchId: string; amount: string; currency: string }[]>(`
    SELECT id,batch_id AS "batchId",amount::text,currency FROM ecommerce_settlement_entries
    WHERE business_id=$1 AND store_id=$2 AND connection_id=$3 AND environment='lab'
      AND import_id<>$4 AND kind='payout' AND match_kind='matched' AND batch_id=ANY($5::text[]) FOR UPDATE`,
  [...ids, batches]);
  const totals = await batchNets(tx, scope, [...prior.map(p => p.batchId),
    ...payouts.flatMap(row => row.entry ? [row.entry.batchId] : [])]);
  const changed = prior.flatMap(p => {
    const batch = totals.get(p.batchId);
    const match = comparePayout(p, batch);
    return match === 'matched' ? [] : [{ id: p.id, entryId: p.id, match, kind: 'payout',
      expected: batch?.net, currency: 'CLP', observed: p.amount, unit: p.currency }];
  });
  for (const row of candidates) {
    if (!row.entry) continue;
    if (!accepted.has(row.id)) row.match = 'duplicate';
    else if (row.entry.kind === 'payout') row.match = comparePayout(row.entry, totals.get(row.entry.batchId));
  }
  if (payouts.length || changed.length) await tx.query(`
    UPDATE ecommerce_settlement_entries e SET match_kind=x.match
    FROM jsonb_to_recordset($1) x(id uuid,match text) WHERE e.id=x.id AND e.connection_id=$2`,
  [JSON.stringify([...payouts.map(({ id, match }) => ({ id, match })), ...changed]), scope.connectionId]);
  const missing = await missingEffects(tx, scope, windowFrom, windowTo, statementLimits.maxRows);
  if (missing.length > statementLimits.maxRows) throw new WindowTooLarge();
  await tx.query(`
    INSERT INTO ecommerce_settlement_rows(import_id,line,fingerprint,entry_id,match_kind,error,observed)
    SELECT $1,line,fingerprint,CASE WHEN match<>'duplicate' AND entry IS NOT NULL THEN id END,match,error,entry
    FROM jsonb_to_recordset($2) x(id uuid,line int,fingerprint text,entry jsonb,match text,error text)`,
  [scope.id, JSON.stringify(candidates)]);
  const cases = [
    ...changed,
    ...candidates.filter(row => row.match !== 'matched').map(row => ({
      line: row.line, entryId: accepted.has(row.id) ? row.id : null, match: row.match,
      kind: row.entry?.kind, providerId: row.entry?.providerId, orderId: row.local?.orderId,
      expected: row.entry?.kind === 'payout' ? totals.get(row.entry.batchId)?.net : row.local?.amount,
      currency: row.entry?.kind === 'payout' ? 'CLP' : row.local?.currency,
      observed: row.entry?.amount, unit: row.entry?.currency,
    })),
    ...missing.map(row => ({ match: 'unmatched_local', kind: row.kind, providerId: row.providerId,
      orderId: row.orderId, expected: row.amount, currency: row.currency })),
  ];
  if (cases.length) await tx.query(`
    INSERT INTO ecommerce_reconciliation_cases
      (business_id,store_id,connection_id,import_id,line,entry_id,order_id,case_kind,kind,provider_id,
       expected_amount,expected_currency,observed_amount,observed_currency)
    SELECT $1,$2,$3,$4,line,"entryId","orderId",match,kind,"providerId",expected,currency,observed,unit
    FROM jsonb_to_recordset($5) x(line int,"entryId" uuid,"orderId" uuid,match text,kind text,
      "providerId" text,expected numeric,currency text,observed bigint,unit text)`, [...ids, JSON.stringify(cases)]);
  return {
    rows: rows.length, matched: candidates.filter(r => r.match === 'matched').length,
    duplicates: candidates.filter(r => r.match === 'duplicate').length,
    invalid: candidates.filter(r => !r.entry).length, issues: cases.length, unmatchedLocal: missing.length,
  };
}
