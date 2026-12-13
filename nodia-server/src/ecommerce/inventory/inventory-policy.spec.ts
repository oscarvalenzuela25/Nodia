import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { normalizeReservation, sortedProducts, validateIds, wholeMillis } from './inventory-policy.js';

describe('inventory commands', () => {
  const command = {
    orderId: randomUUID(), checkoutAttemptId: randomUUID(), reservationId: randomUUID(),
    expiresAt: '2027-01-01T00:00:00Z',
    lines: ['9007199254740993', '9007199254740992', '99', '2'].map(productId => ({
      productId, variantId: randomUUID(), quantityMillis: '1000',
    })),
  };
  it('locks in numeric order without truncating bigint keys or changing the caller', () => {
    const result = normalizeReservation(command);
    expect(result.lines.map(line => line.productId)).toEqual(['2', '99', '9007199254740992', '9007199254740993']);
    expect(normalizeReservation({ ...command, lines: [...command.lines].reverse(),
      expiresAt: '2027-01-01T00:00:00.000Z', purpose: 'initial' })).toEqual(result);
    expect(command.lines[0].productId).toBe('9007199254740993');
  });
  it('rejects ambiguous or out-of-range sets before SQL', () => {
    for (const ids of [[], ['1', '1'], ['01'], ['0'], ['9223372036854775808'],
      Array.from({ length: 101 }, (_, i) => String(i + 1))]) {
      expect(() => sortedProducts(ids)).toThrow();
    }
    expect(() => validateIds('not-a-uuid')).toThrow();
  });
  it('requires an exact whole number of units within the stock ceiling', () => {
    expect(wholeMillis('2147483647000')).toBe(2147483647000);
    for (const millis of ['0', '-1000', '125', '1125', '1e3', '01000', '2147483648000']) {
      expect(() => wholeMillis(millis)).toThrow();
    }
  });
  it('rejects invalid calendars and ambiguous deadlines', () => {
    for (const expiresAt of ['2027-02-29T00:00:00Z', '2027-01-01', '2027-01-01T00:00:00']) {
      expect(() => normalizeReservation({ ...command, expiresAt })).toThrow();
    }
  });
});
