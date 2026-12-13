import type { RefundEntry } from '../checkout/fintoc/refund-contract.js';

export type Observation = {
  remote: RefundEntry['state'] | null;
  providerId: string | null;
  observedAmount: string | null;
  amount: string;
};
export type ActiveStatus = 'requested' | 'submitting' | 'pending' | 'uncertain';

// A lease expiring is not permission to repeat a creation. Recovery of a lost
// receipt also requires the adapter's original key and unexpired retry window.
export function refundAction(job: Observation & { status: ActiveStatus; recovery: boolean }) {
  if (job.remote === 'succeeded' || job.remote === 'failed' || job.remote === 'canceled') return null;
  if (job.providerId) {
    if (job.observedAmount !== null && job.observedAmount !== job.amount && !job.recovery) return null;
    return 'observe';
  }
  if (job.remote) return job.recovery ? 'recover' : null;
  if (job.status === 'requested' || job.status === 'submitting' || job.recovery) return 'submit';
  return null;
}

type Outcome = { status: 'confirmed' | 'failed' | 'pending' | 'uncertain'; incident: string | null };

export function refundOutcome(read: Observation, blocked: string | null): Outcome {
  if (read.providerId && read.observedAmount !== null && read.observedAmount !== read.amount)
    return { status: 'uncertain', incident: 'AMOUNT_MISMATCH' };
  if (read.providerId && read.observedAmount === read.amount) {
    if (read.remote === 'succeeded') return { status: 'confirmed', incident: null };
    if (read.remote === 'failed' || read.remote === 'canceled')
      return { status: 'failed', incident: read.remote === 'failed' ? 'PROVIDER_FAILED' : 'PROVIDER_CANCELED' };
    if (read.remote === 'pending' && !blocked) return { status: 'pending', incident: null };
  }
  return { status: 'uncertain', incident: blocked ?? (read.providerId ? 'UNVERIFIED' : 'RECEIPT_UNKNOWN') };
}
