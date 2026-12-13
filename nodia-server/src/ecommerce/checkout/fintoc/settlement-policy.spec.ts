import { describe, expect, it } from 'vitest';
import { settlementAction } from './settlement-policy.js';

const paid = { result: 'succeeded', payment: 'succeeded', session: 'finished', remaining: 2,
  review: null, scheduled: false };

describe('verified Fintoc settlement', () => {
  it('requires a matching payment, closed session and no pending evidence', () => {
    expect(settlementAction(paid)).toBe('capture');
    expect(settlementAction({ ...paid, scheduled: true })).toBe('wait');
    for (const change of [{ payment: 'failed' }, { result: 'pending' }, { session: 'expired' },
      { session: 'in_progress' }, { review: 'contradiction' }])
      expect(settlementAction({ ...paid, ...change })).toBe('review');
  });

  it('never releases inventory for an open session or an unresolved payment', () => {
    const failed = { ...paid, payment: 'failed', result: 'abandoned', session: 'in_progress' };
    expect(settlementAction(failed)).toBe('wait');
    expect(settlementAction({ ...failed, remaining: 0 })).toBe('review');
    expect(settlementAction({ ...failed, session: 'expired' })).toBe('declined');
    expect(settlementAction({ ...failed, session: 'expired', result: 'unresolved' })).toBe('review');
    expect(settlementAction({ ...failed, session: 'expired', payment: null, result: 'unobserved' })).toBe('expired');
  });
});
