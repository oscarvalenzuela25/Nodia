import { describe, expect, it } from 'vitest';
import { allocateRefund, availableRefunds, type Allocation, type Original } from './refund-allocation.js';

const orderLineId = '17cac6f5-8a55-4a75-a319-36f92a41cb66';
const line = { orderLineId, quantity: 3, unitBaseMinor: '120', unitEffectiveMinor: '102',
  unitTaxMinor: ['17', '16', '16'], taxMinor: '49', discountMinor: '54', totalMinor: '306' };
const order: Original = { amountMinor: '366', shippingMinor: '60', shippingTaxMinor: '10', lines: [line] };
const one = { lines: [{ orderLineId, quantity: 1 }], includeShipping: false, reason: 'warranty' };
const shipping = { lines: [], includeShipping: true, reason: 'shipping_adjustment' };
const take = (used: Allocation[]): Allocation => ({ ...allocateRefund(order, used, one), returnId: null });

describe('refund allocation from frozen checkout units', () => {
  it('reuses the precise rounding share of a rejected unit without reallocating a later unit', () => {
    const first = take([]);
    const second = take([first]);
    expect(second.breakdown.lines[0]).toMatchObject({ unitIndexes: [1], taxMinor: '16', discountMinor: '18' });
    const rest = allocateRefund(order, [second], { ...one, lines: [{ orderLineId, quantity: 2 }], includeShipping: true });
    expect(rest.breakdown.lines[0]).toEqual({ orderLineId, quantity: 2, unitIndexes: [0, 2],
      subtotalMinor: '240', netMinor: '171', taxMinor: '33', totalMinor: '204', discountMinor: '36' });
    expect(rest.breakdown).toMatchObject({ taxMinor: '43', shippingTaxMinor: '10', netMinor: '221' });
    expect(BigInt(rest.amount) + BigInt(second.amount)).toBe(366n);
  });

  it('preserves exemption and rejects inconsistent tax snapshots', () => {
    const exempt = { ...line, taxMinor: '0', unitTaxMinor: ['0', '0', '0'] };
    expect(allocateRefund({ ...order, lines: [exempt] }, [], one).breakdown).toMatchObject({ netMinor: '102', taxMinor: '0' });
    expect(() => allocateRefund({ ...order, lines: [{ ...exempt, taxMinor: '1' }] }, [], one)).toThrow();
  });

  it('allows freight exactly once and counts reserved principal against the charge', () => {
    const freight = { ...allocateRefund(order, [], shipping), returnId: null };
    expect(freight.amount).toBe('60');
    expect(() => allocateRefund(order, [freight], shipping)).toThrow();
    expect(() => allocateRefund(order, [], { ...shipping, reason: 'warranty' })).toThrow();
    expect(() => allocateRefund({ ...order, amountMinor: '161' }, [freight], one)).toThrow();
    expect(() => allocateRefund(order, [], { ...one, lines: [...one.lines,
      { orderLineId: orderLineId.toUpperCase(), quantity: 1 }] })).toThrow();
  });

  it('shows the balance by line, by return and by shipping before opening another quote', () => {
    const returnId = 'e8969ba0-3f7c-4cff-bad2-4429399bbb15';
    const received = { returnId, state: 'received', lines: [{
      returnLineId: 'b6ed3bee-e113-4580-8841-84ac47986422', orderLineId, quantity: 1,
      received: 1, rejected: 0, restocked: 1, writtenOff: 0, inspectionPending: 0,
    }] } as const;
    const returns = [{ ...received, lines: [...received.lines] }];
    const product = { ...take([]), returnId };
    expect(availableRefunds(order.lines, order.shippingMinor, [product], returns)).toEqual({
      lines: [{ orderLineId, quantity: 2 }], shipping: true, returns: [{ returnId, lines: [] }],
    });
    const freight = allocateRefund(order, [product], shipping);
    expect(availableRefunds(order.lines, order.shippingMinor, [product, freight], returns)).toEqual({
      lines: [{ orderLineId, quantity: 2 }], shipping: false, returns: [{ returnId, lines: [] }],
    });
    const remainder = allocateRefund(order, [product], { ...one, lines: [{ orderLineId, quantity: 2 }] });
    expect(availableRefunds(order.lines, order.shippingMinor, [product, remainder], returns)).toEqual({
      lines: [], shipping: true, returns: [{ returnId, lines: [] }],
    });
  });

  it('enforces the attached case limit independently of the remaining units of the order', () => {
    const eligible = new Map([[orderLineId, 1]]);
    const used = [{ ...take([]), returnId: 'case' }];
    expect(() => allocateRefund(order, used, { ...one, returnId: 'case' }, eligible)).toThrow();
    expect(allocateRefund(order, used, { ...one, returnId: 'other' }, eligible).amount).toBe('102');
  });
});
