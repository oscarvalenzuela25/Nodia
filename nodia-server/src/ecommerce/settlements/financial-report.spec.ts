import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { describe, expect, it } from 'vitest';
import { FinancialReportQueryDto } from '../dto/financial-report.dto.js';
import { checkFinancialWindow, financialCsv, summarizeFinance } from './financial-report.js';

const query: FinancialReportQueryDto = {
  businessId: '076a3a26-149f-4bff-834d-d1f301713843',
  from: '2026-04-04T23:30:00-03:00', to: '2026-04-04T23:30:00-04:00',
  axis: 'settlementsPosted', currency: 'CLP',
};
const movement = { source: 'settlement', kind: 'capture', count: 1, amount: '9007199254740993',
  fees: 1, fee: '5', withholdings: 1, withholding: '0', nets: 1, net: '9007199254740988' } as const;
const fact = {
  source: 'settlement', kind: 'adjustment', orderNumber: null, occurredAt: query.from, postedAt: query.to,
  currency: 'CLP', amount: '-23', fee: '0', withholding: null, net: '-23', matchKind: 'unverified',
  entryKey: 'A1', batchId: 'BT:1',
};

describe('financial reporting', () => {
  it('accepts the repeated civil hour as two instants and rejects missing offsets or uncontrolled filters', () => {
    const validate = (fields: Record<string, unknown>) => validateSync(
      plainToInstance(FinancialReportQueryDto, { ...query, ...fields }), { whitelist: true, forbidNonWhitelisted: true });
    expect(validate({})).toHaveLength(0);
    expect(() => checkFinancialWindow(query, false)).not.toThrow();
    expect(() => checkFinancialWindow({ ...query, to: '2026-04-05T02:30:00Z' }, false)).toThrow();
    for (const fields of [{ to: '2026-04-06T00:00:00' }, { from: '2026-02-30T00:00:00Z' },
      { currency: 'USD' }, { axis: 'unknown' }, { scope: 'other' }, { from: [query.from] }]) {
      expect(validate(fields).length).toBeGreaterThan(0);
    }
  });

  it('separates payouts, keeps signed components and preserves totals beyond JS safe integers', () => {
    const totals = summarizeFinance(query, 'America/Santiago', { asOf: query.to, groups: [
      movement, { ...movement, kind: 'reversal', amount: '2', fee: '0', net: '-2' },
      { ...movement, kind: 'refund', amount: '3', fee: '0', net: '-3' },
      { ...movement, kind: 'adjustment', amount: '-1', fee: '0', net: '-1' },
      { ...movement, kind: 'payout', amount: '9007199254740982', fees: 0, fee: null, nets: 0, net: null },
    ] });
    expect(totals.settlements).toEqual({ count: 4, amount: '9007199254740987' });
    expect(totals.net).toEqual({ count: 4, amount: '9007199254740982' });
    expect(totals.payouts).toEqual({ count: 1, amount: totals.net.amount });
    expect(totals.captures.amount).toBeNull();
    expect(totals.adjustments.amount).toBe('-1');
    expect(totals.withholdings.amount).toBe('0');
  });

  it('does not report partial fees as a total when either a field or a related statement is absent', () => {
    const partial = summarizeFinance(query, null, { asOf: query.to,
      groups: [{ ...movement, count: 2, withholdings: 2, nets: 0, net: null }] });
    expect(partial.fees).toEqual({ count: 1, amount: null });
    expect(partial.withholdings).toEqual({ count: 2, amount: '0' });
    expect(partial.net).toEqual({ count: 0, amount: null });
    const unmatched = summarizeFinance({ ...query, axis: 'paymentsOccurred' }, null, {
      asOf: query.to, groups: [movement, { ...movement, source: 'web', count: 2 }],
    });
    expect(unmatched.fees.amount).toBeNull();
    expect(unmatched.net.amount).toBeNull();
    expect(unmatched.pendingRefunds).toEqual({ count: 0, amount: '0' });
    expect(unmatched.orders.amount).toBeNull();
  });

  it('protects formula cells and preserves numeric signs, zeroes and missing values in CSV', () => {
    const csv = financialCsv([{ ...fact, entryKey: ' =HYPERLINK("a","b")', batchId: '@foo' }]);
    expect(csv.split('\r\n')[1]).toContain(`,CLP,-23,0,,-23,unverified,"' =HYPERLINK(""a"",""b"")",'@foo`);
    expect(financialCsv([]).split('\r\n')).toHaveLength(2);
  });

  it('rejects oversized periods and exports rather than silently truncating', () => {
    const jan = { ...query, from: '2026-01-01T00:00:00Z', to: '2026-02-01T00:00:00Z' };
    expect(() => checkFinancialWindow(jan, true)).not.toThrow();
    expect(() => checkFinancialWindow({ ...jan, to: '2026-02-01T00:00:00.001Z' }, true)).toThrow();
    expect(() => checkFinancialWindow({ ...jan, to: '2026-04-05T00:00:00Z' }, false)).toThrow();
    expect(() => financialCsv(Array.from({ length: 5001 }, () => fact))).toThrow();
  });
});
