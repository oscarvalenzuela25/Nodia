import type { StatementEntry } from './statement.js';

export interface LocalEffect {
  kind: 'capture' | 'refund'; review?: boolean; providerId: string; orderId: string; amount: string; currency: string;
}

export type Match = 'matched' | 'unmatched_provider' | 'unmatched_local' | 'amount_mismatch' |
  'currency_mismatch' | 'unverified' | 'duplicate';

export function compareMovement(entry: StatementEntry, local?: LocalEffect): Match {
  if (entry.kind === 'payout') return 'unverified';
  if (entry.kind !== 'adjustment') {
    if (!entry.providerId) return 'unverified';
    if (!local || local.kind !== entry.kind || local.providerId !== entry.providerId) return 'unmatched_provider';
    if (local.currency !== entry.currency) return 'currency_mismatch';
    if (local.amount !== entry.amount) return 'amount_mismatch';
  }
  if (entry.currency !== 'CLP') return 'currency_mismatch';
  if (entry.fee === null || entry.withholding === null || entry.net === null) return 'unverified';
  const gross = BigInt(entry.amount) * (entry.kind === 'refund' ? -1n : 1n);
  if (gross - BigInt(entry.fee) - BigInt(entry.withholding) !== BigInt(entry.net)) return 'amount_mismatch';
  // A standalone adjustment is a statement fact only, pending review of external evidence.
  return entry.kind === 'adjustment' || local?.review ? 'unverified' : 'matched';
}

export interface BatchNet { count: number; net: string | null; }

export function comparePayout(entry: Pick<StatementEntry, 'currency' | 'amount'>, batch?: BatchNet): Match {
  if (entry.currency !== 'CLP') return 'currency_mismatch';
  if (!batch?.count || batch.net === null) return 'unverified';
  return BigInt(entry.amount) === BigInt(batch.net) ? 'matched' : 'amount_mismatch';
}
