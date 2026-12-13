import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { describe, expect, it } from 'vitest';
import { EcommerceReturnCreateDto, EcommerceReturnReceiveDto } from '../dto/returns.dto.js';
import { assertAvailable, assertEligible, occurrence, planDecisions, returnState } from './returns-policy.js';

const id = 'afde2cb4-f85c-4015-8421-e33587f910b3';
const line = { returnLineId: id, orderLineId: 'ef61f2c7-ed20-4b39-b084-2081dcd3cdc2', quantity: 5,
  received: 3, restocked: 2, writtenOff: 0, rejected: 1, inspectionPending: 1 };
const input = { returnLineId: id, disposition: 'write_off', quantity: 1 } as const;
const requested = { orderLineId: line.orderLineId, quantity: 1 };

describe('physical returns', () => {
  it('admits only converted handoffs or debited cancellations with the matching reason', () => {
    const order = { converted: true, status: 'closed', fulfillment: 'collected' };
    expect(() => assertEligible(order, 'warranty')).not.toThrow();
    expect(() => assertEligible(order, 'cancellation')).toThrow();
    expect(() => assertEligible({ ...order, fulfillment: 'ready_for_pickup' }, 'withdrawal')).toThrow();
    const pending = { converted: true, status: 'cancellation_pending', fulfillment: 'cancelled' };
    expect(() => assertEligible(pending, 'cancellation')).not.toThrow();
    expect(() => assertEligible(pending, 'commercial')).toThrow();
    expect(() => assertEligible({ ...pending, converted: false }, 'cancellation')).toThrow();
  });

  it('binds positive whole quantities to remaining units and rejects case aliases on both commands', () => {
    const remaining = new Map([[line.orderLineId, 1]]);
    expect(() => assertAvailable([requested], remaining)).not.toThrow();
    for (const quantity of [-1, 0, 0.5, 2]) {
      expect(() => assertAvailable([{ ...requested, quantity }], remaining)).toThrow();
      expect(() => planDecisions([line], 'receive', [{ ...input, quantity }])).toThrow();
    }
    expect(() => assertAvailable([requested, { ...requested, orderLineId: line.orderLineId.toUpperCase() }],
      remaining)).toThrow();
    expect(() => planDecisions([line], 'receive', [input, { ...input, returnLineId: id.toUpperCase() }])).toThrow();
  });

  it('keeps rejected quantities out of inventory and bounds inspections independently from receipts', () => {
    expect(planDecisions([line], 'reject_remaining', [input])[0].disposition).toBe('rejected');
    expect(() => planDecisions([line], 'reject_remaining', [{ ...input, disposition: 'restock' }])).toThrow();
    // Rejecting the entire case must not tell the guest any goods arrived.
    const rejected = { ...line, received: 0, restocked: 0, inspectionPending: 0, rejected: line.quantity };
    expect(returnState([rejected])).toBe('open');
    expect(planDecisions([rejected], 'close', [])).toEqual([]);
    const received = { ...line, rejected: 2 };
    expect(returnState([line])).toBe('partially_received');
    expect(returnState([received])).toBe('received');
    expect(() => planDecisions([received], 'resolve_inspection', [{ ...input, quantity: 2 }])).toThrow();
    expect(() => planDecisions([received], 'resolve_inspection', [{ ...input, disposition: 'inspection_pending' }])).toThrow();
    expect(planDecisions([received], 'resolve_inspection', [input])[0].quantity).toBe(1);
    expect(() => planDecisions([received], 'receive', [input])).toThrow();
    expect(() => planDecisions([received], 'close', [])).toThrow();
    const done = { ...received, writtenOff: 1, inspectionPending: 0 };
    expect(() => planDecisions([done], 'close', [input])).toThrow();
    expect(() => planDecisions([done, line], 'close', [])).toThrow();
    expect(planDecisions([done], 'close', [])).toEqual([]);
  });

  it('bounds observations by the last actual event and the database clock', () => {
    const first = new Date('2026-12-12T19:00:00Z');
    const now = new Date('2026-12-12T19:30:00Z');
    expect(occurrence(undefined, first, now)).toEqual(now);
    expect(occurrence('2026-12-12T16:00:00-03:00', first, now)).toEqual(first);
    for (const at of ['bad', '2026-12-12T18:59:59Z', '2026-12-12T19:30:00.001Z'])
      expect(() => occurrence(at, first, now)).toThrow();
  });

  it('rejects malformed timestamps, control characters, nested arrays and client-supplied inventory keys', () => {
    const data = { businessId: id, expectedVersion: '3' };
    const options = { whitelist: true, forbidNonWhitelisted: true };
    const create = (reason: string) => validateSync(plainToInstance(EcommerceReturnCreateDto,
      { ...data, reason, reasonKind: 'withdrawal', lines: [requested] }), options);
    expect(create('Embalaje abierto')).toHaveLength(0);
    expect(create('texto\u0000oculto')).not.toHaveLength(0);
    const receive = (lines: unknown[], occurredAt = '2026-12-12T19:30:00Z') =>
      validateSync(plainToInstance(EcommerceReturnReceiveDto, { ...data, lines, occurredAt }), options);
    expect(receive([input])).toHaveLength(0);
    expect(receive([input], '2026-02-30T12:00:00Z')).not.toHaveLength(0);
    expect(receive([input], '2026-12-12T19:30:00')).not.toHaveLength(0);
    expect(receive([[input]])).not.toHaveLength(0);
    expect(receive([{ ...input, productId: '6' }])).not.toHaveLength(0);
  });
});
