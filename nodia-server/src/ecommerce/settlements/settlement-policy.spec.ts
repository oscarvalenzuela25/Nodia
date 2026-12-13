import { describe, expect, it } from 'vitest';
import { compareMovement, comparePayout, type LocalEffect } from './settlement-policy.js';
import type { StatementEntry } from './statement.js';

const entry: StatementEntry = {
  entryKey: 'a', batchId: 'b', providerId: 'test', kind: 'capture', currency: 'CLP',
  amount: '100', fee: '3', withholding: '0', net: '97',
  occurredAt: '2026-12-11T23:00:00Z', postedAt: '2026-12-12T07:00:00Z',
};
const local: LocalEffect = { kind: 'capture', currency: 'CLP', providerId: 'test', amount: '100', orderId: 'o' };

describe('matching settlement evidence', () => {
  it('requires the exact identity and kind before comparing any values', () => {
    expect(compareMovement(entry, local)).toBe('matched');
    expect(compareMovement(entry, { ...local, providerId: 'other' })).toBe('unmatched_provider');
    expect(compareMovement({ ...entry, providerId: null }, local)).toBe('unverified');
    expect(compareMovement({ ...entry, kind: 'reversal' }, local)).toBe('unmatched_provider');
    expect(compareMovement({ ...entry, currency: 'USD' }, local)).toBe('currency_mismatch');
    expect(compareMovement({ ...entry, amount: '101' }, local)).toBe('amount_mismatch');
  });

  it('deducts fees from signed refunds and keeps missing evidence distinct from zero', () => {
    const refund = { ...entry, kind: 'refund', net: '-103' } as const;
    const effect = { ...local, kind: 'refund' } as const;
    expect(compareMovement(refund, effect)).toBe('matched');
    expect(compareMovement({ ...refund, net: '-97' }, effect)).toBe('amount_mismatch');
    expect(compareMovement({ ...refund, withholding: null }, effect)).toBe('unverified');
    expect(compareMovement({ ...refund, fee: null }, effect)).toBe('unverified');
    expect(compareMovement({ ...refund, net: null }, effect)).toBe('unverified');
  });

  it('matches an aggregate payout only to a complete batch', () => {
    const payout = { ...entry, kind: 'payout', fee: null, net: null } as const;
    expect(comparePayout(payout)).toBe('unverified');
    expect(comparePayout(payout, { count: 2, net: null })).toBe('unverified');
    expect(comparePayout(payout, { count: 2, net: '100' })).toBe('matched');
    expect(comparePayout(payout, { count: 2, net: '99' })).toBe('amount_mismatch');
  });
});
