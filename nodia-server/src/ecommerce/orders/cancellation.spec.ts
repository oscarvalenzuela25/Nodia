import { describe, expect, it } from 'vitest';
import { canCancelLocally } from './cancellation.js';

describe('cancelling checkout before any provider exposure', () => {
  const queued = {
    orderStatus: 'pending_payment', status: 'queued', job: 'ready',
    active: true, conflict: false, exposed: false, captured: false,
  };

  it('can fence a local lease that has not dispatched its operation', () => {
    expect(canCancelLocally(queued)).toBe(true);
    expect(canCancelLocally({ ...queued, job: 'leased' })).toBe(true);
  });

  it('keeps ambiguous or paid attempts out of the local release path', () => {
    for (const patch of [
      { exposed: true }, { captured: true }, { active: false }, { conflict: true },
      { orderStatus: 'confirmed' }, { status: 'uncertain' }, { job: 'completed' },
      { job: 'leased', exposed: true }, { job: 'uncertain' },
    ]) expect(canCancelLocally({ ...queued, ...patch })).toBe(false);
  });
});
