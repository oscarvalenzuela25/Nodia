import { describe, expect, it } from 'vitest';
import { decideRead } from './reconciliation-policy.js';

const history = { generation: 2, remaining: 10, notified: false, timeMs: 120_000, events: [], prior: [] };
const paid = { kind: 'observed', status: 'finished', sessionId: 'cs_local', paymentId: 'pi_local',
  paymentType: 'bank_transfer', paymentStatus: 'succeeded', payment: 'succeeded' } as const;
const waiting = { ...paid, payment: 'pending', paymentStatus: 'requires_action' } as const;

describe('Fintoc observation decisions', () => {
  it('keeps waiting for an actual observation after a success signal or a lost read', () => {
    expect(decideRead(waiting, { ...history, events: ['payment_intent.succeeded'] }, 0.5)).toEqual({
      delayMs: 3000, cooldownMs: 0,
    });
    expect(decideRead({ kind: 'uncertain', reason: 'transport' }, history, 0)).toMatchObject({ delayMs: 2000 });
    expect(decideRead({ kind: 'uncertain', reason: 'unresolved' }, { ...history, generation: 3 }, 0))
      .toMatchObject({ delayMs: 4000 });
  });

  it('retains terminal disagreements and ignores obsolete pending signals', () => {
    expect(decideRead(paid, { ...history, events: ['payment_intent.pending'], remaining: 0 })).toEqual({});
    for (const change of [{ prior: ['failed'] }, { events: ['checkout_session.expired'] },
      { events: ['payment_intent.rejected'] }])
      expect(decideRead(paid, { ...history, ...change })).toEqual({ review: 'contradiction' });
    expect(decideRead(waiting, { ...history, prior: ['succeeded'] })).toEqual({ review: 'contradiction' });
    expect(decideRead({ kind: 'uncertain', reason: 'session_changed' }, history)).toEqual({ review: 'session_changed' });
  });

  it('rechecks a concurrent notification without breaking cooldown, deadline or budget', () => {
    const fresh = { ...history, notified: true };
    expect(decideRead(paid, fresh)).toMatchObject({ delayMs: 0 });
    const throttled = { kind: 'uncertain', reason: 'rate_limit', retryAfterSeconds: 10 } as const;
    expect(decideRead(throttled, fresh)).toEqual({ delayMs: 10000, cooldownMs: 10000 });
    expect(decideRead(throttled, { ...fresh, timeMs: 10_000 })).toEqual({ review: 'deadline' });
    expect(decideRead(paid, { ...history, timeMs: 0 })).toEqual({ review: 'deadline' });
    expect(decideRead(waiting, { ...fresh, remaining: 0 })).toEqual({ review: 'exhausted' });
  });
});
