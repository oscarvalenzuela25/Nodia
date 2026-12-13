import { describe, expect, it } from 'vitest';
import { refundAction, refundOutcome, type Observation } from './refund-worker-policy.js';

const noReceipt: Observation = { remote: null, providerId: null, amount: '999', observedAmount: null };
const success: Observation = { remote: 'succeeded', providerId: 'ref_local', amount: '999', observedAmount: '999' };

describe('refund recovery', () => {
  it('never repeats a claimed creation on lease expiry, even without a receipt', () => {
    const job = { ...noReceipt, status: 'submitting', recovery: false } as const;
    expect(refundAction(job)).toBe('submit');
    for (const remote of ['submitting', 'uncertain'] as const) {
      expect(refundAction({ ...job, remote })).toBeNull();
      expect(refundAction({ ...job, remote, recovery: true })).toBe('recover');
      expect(refundAction({ ...job, remote, recovery: true, providerId: 'ref_local' })).toBe('observe');
    }
    expect(refundAction({ ...job, status: 'uncertain', recovery: true, providerId: 'ref_local' })).toBe('observe');
  });

  it('restores terminal results from the journal without contacting the provider', () => {
    for (const remote of ['succeeded', 'failed', 'canceled'] as const) {
      const read = { ...success, remote };
      expect(refundAction({ ...read, status: 'submitting', recovery: true })).toBeNull();
      expect(refundOutcome(read, null).status).toBe(remote === 'succeeded' ? 'confirmed' : 'failed');
    }
  });

  it('holds funds on unverified, missing or discrepant evidence, including zero', () => {
    expect(refundOutcome({ ...success, observedAmount: null }, null).status).toBe('uncertain');
    expect(refundOutcome({ ...success, providerId: null }, null).status).toBe('uncertain');
    const mismatch = { ...success, remote: 'uncertain', observedAmount: '0', status: 'uncertain' } as const;
    expect(refundOutcome(mismatch, null)).toEqual({ status: 'uncertain', incident: 'AMOUNT_MISMATCH' });
    expect(refundAction({ ...mismatch, recovery: false })).toBeNull();
    expect(refundAction({ ...mismatch, recovery: true })).toBe('observe');
  });
});
