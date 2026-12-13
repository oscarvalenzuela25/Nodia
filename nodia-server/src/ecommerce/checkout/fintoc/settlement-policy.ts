export type PaymentEvidence = {
  result: string | null; session: string | null; payment: string | null;
  review: string | null; scheduled: boolean; remaining: number;
};

export function settlementAction(e: PaymentEvidence) {
  if (e.review) return 'review';
  if (e.scheduled) return 'wait';
  if (e.session === 'finished' && e.payment === 'succeeded' && e.result === 'succeeded') return 'capture';
  // Failure of one payment is not proof that the hosted session cannot collect another.
  if (e.session === 'expired' || e.session === 'finished') {
    if (e.session === 'expired' && e.result === 'unobserved' && e.payment === null) return 'expired';
    if (e.payment === 'expired' && e.result === 'expired') return 'expired';
    if ((e.payment === 'failed' && ['abandoned', 'failed'].includes(e.result ?? ''))
        || (e.payment === 'rejected' && e.result === 'rejected')) return 'declined';
  }
  if (e.session === 'in_progress' && e.remaining > 0 && e.payment !== 'succeeded') return 'wait';
  return 'review';
}
