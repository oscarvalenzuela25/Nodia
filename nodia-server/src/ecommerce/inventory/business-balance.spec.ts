import { describe, expect, it } from 'vitest';
import { planBusinessBalance } from './business-balance.js';

const position = {
  business_id: '11111111-1111-4111-8111-111111111111',
  location_id: '22222222-2222-4222-8222-222222222222',
  product_id: '9007199254740993',
  enrollment_state: 'enabled' as const,
  measurement_unit: 'unit',
  balance_millis: '1125',
  held_millis: '1000',
};
const change = {
  businessId: position.business_id,
  productId: position.product_id,
  before: 1.125,
  after: 1,
};
const candidate = {
  id: position.product_id,
  business_id: position.business_id,
  measurement_unit: 'unit' as const,
  is_active: true,
  track_stock: true,
  allow_zero_stock_sales: false,
  stock: 1,
};

describe('Native stock writers with a web commitment', () => {
  it('lets POS consume the exact fractional remainder, preserving the held unit', () => {
    expect(planBusinessBalance(change, position, 'pos_sale')).toEqual({
      before: 1125, after: 1000, suspend: false,
    });
    expect(() => planBusinessBalance({ ...change, after: 0.999 }, position, 'pos_sale'))
      .toThrow('business:sale_stock_reserved');
  });

  it('rejects stale absolute writes and replacements below the commitment', () => {
    expect(() => planBusinessBalance({ ...change, before: 1 }, position, 'manual_adjust'))
      .toThrow('product:version_conflict');
    expect(() => planBusinessBalance({ ...change, after: 0 }, position, 'ocr_adjust'))
      .toThrow('product:stock_reserved');
    expect(planBusinessBalance({ ...change, after: 1.25 }, position, 'ocr_adjust').after).toBe(1250);
  });

  it.each([{ is_active: false }, { track_stock: false }, { allow_zero_stock_sales: true }])(
    'blocks eligibility changes while held and suspends only after release (%o)',
    (fields) => {
      const update = { ...change, candidate: { ...candidate, ...fields } };
      expect(() => planBusinessBalance(update, position, 'manual_adjust')).toThrow('product:stock_reserved');
      expect(planBusinessBalance(update, { ...position, held_millis: '0' }, 'manual_adjust').suspend).toBe(true);
    },
  );

  it('prevents changing the scope or reinterpreting the unit of an enrolled position', () => {
    const released = { ...position, held_millis: '0' };
    expect(() => planBusinessBalance(
      { ...change, candidate: { ...candidate, business_id: position.location_id } }, released, 'manual_adjust',
    )).toThrow('product:business_locked');
    expect(() => planBusinessBalance(
      { ...change, candidate: { ...candidate, measurement_unit: 'kg' } }, released, 'ocr_adjust',
    )).toThrow('product:inventory_unit_mismatch');
  });
});
