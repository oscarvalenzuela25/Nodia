import { describe, expect, it } from 'vitest';
import { availableOrderActions, transition, type OrderPosition } from './fulfillment.js';

const now = new Date('2026-12-12T18:20:00.000Z');
const order: OrderPosition = {
  version: '4', orderState: 'confirmed', kind: 'shipping', paid: true, converted: true,
  fulfillmentState: 'preparing', lastEvent: new Date('2026-12-12T18:10:00.000Z'), now,
};
const body = { expectedVersion: '4', businessId: 'business' };
const dispatch = { action: 'dispatch', body: { ...body, carrier: 'Lab', trackingCode: 'TRACK' } } as const;

describe('one fulfillment per order', () => {
  it('projects only the same permitted transitions offered by the write policy', () => {
    const grants = ['orders:fulfill','orders:cancel'];
    expect(availableOrderActions(order, grants)).toEqual(['dispatch','cancel']);
    expect(availableOrderActions(order, ['orders:read'])).toEqual([]);
    expect(availableOrderActions({ ...order, kind: 'pickup' }, grants)).toEqual(['ready_for_pickup','cancel']);
    expect(availableOrderActions({ ...order, converted: false }, grants)).toEqual(['cancel']);
    expect(availableOrderActions({ ...order, fulfillmentState: 'dispatched' }, grants)).toEqual(['deliver']);
    expect(availableOrderActions({ ...order, orderState: 'closed' }, grants)).toEqual([]);
  });
  it('requires independent proof of payment, order eligibility and stock conversion', () => {
    for (const missing of [{ paid: false }, { converted: false }, { orderState: 'attention_required' as const }]) {
      expect(() => transition({ ...order, ...missing }, dispatch)).toThrow();
    }
    expect(transition(order, dispatch).state).toBe('dispatched');
  });

  it('binds the optional link to the exact approved carrier path and tracking code', () => {
    for (const trackingUrl of [
      'https://tracking.example.test/track/OTHER', 'https://tracking.example.test/track/TRACK?ref=other',
      'http://tracking.example.test/track/TRACK',
    ]) expect(() => transition(order, { ...dispatch, body: { ...dispatch.body, trackingUrl } })).toThrow();
  });

  it('uses the actual handoff boundary even if a pickup is already ready', () => {
    const command = { action: 'cancel', body: { ...body, reason: 'Duplicate' } } as const;
    expect(transition({ ...order, kind: 'pickup', fulfillmentState: 'ready_for_pickup' }, command).state).toBe('cancelled');
    for (const fulfillmentState of ['dispatched', 'delivered', 'collected'] as const) {
      expect(() => transition({ ...order, fulfillmentState }, command)).toThrow();
    }
  });

  it('accepts an observed delivery only in the interval after dispatch and through server time', () => {
    const deliver = (occurredAt: string) => transition({ ...order, fulfillmentState: 'dispatched' },
      { action: 'deliver', body: { ...body, occurredAt } });
    expect(() => deliver('2026-12-12T18:09:59.999Z')).toThrow();
    expect(() => deliver('2026-12-12T18:20:00.001Z')).toThrow();
    expect(deliver('2026-12-12T15:10:00-03:00').occurredAt).toEqual(order.lastEvent);
    expect(deliver(now.toISOString()).state).toBe('delivered');
  });
});
