import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { describe, expect, it } from 'vitest';
import { normalizeEcommerceStaffCapabilities } from '../ecommerce-store-policy.js';
import { publicAvailability } from '../inventory/read-availability.js';
import { AvailabilityQueryDto, InventoryQueryDto } from './ecommerce-inventory.dto.js';

const id = 'f748315e-b86e-4136-a2de-335f5bbafdcd';

describe('inventory query limits and scope', () => {
  it('accepts a scalar variant but rejects duplicates, foreign input fields and oversized requests', () => {
    const dto = plainToInstance(AvailabilityQueryDto, { variantId: id });
    expect(validateSync(dto)).toEqual([]);
    expect(dto.variantId).toEqual([id]);
    const many = Array.from({ length: 101 }, (_, i) => id.slice(0, -3) + String(i).padStart(3, '0'));
    for (const input of [
      {}, { variantId: [] }, { variantId: [id, id.toUpperCase()] }, { variantId: [id, 22] },
      { variantId: id, businessId: id }, { variantId: many },
    ]) {
      const invalid = plainToInstance(AvailabilityQueryDto, input);
      expect(validateSync(invalid, { whitelist: true, forbidNonWhitelisted: true })).not.toHaveLength(0);
    }
  });

  it('preserves bigint cursors and rejects imprecise or unbounded pages', () => {
    const parse = (fields: object) => plainToInstance(InventoryQueryDto, { businessId: id, ...fields });
    const valid = parse({ status: 'issues', limit: '100', cursor: '9223372036854775807' });
    expect(validateSync(valid)).toEqual([]);
    expect(valid.limit).toBe(100);
    for (const invalid of [
      { status: 'draft' }, { limit: '0' }, { limit: '101' }, { limit: '1e1' }, { limit: null },
      { cursor: '9223372036854775808' }, { cursor: '01' }, { cursor: 23 }, { businessId: null },
    ]) {
      expect(validateSync(parse(invalid))).not.toHaveLength(0);
    }
  });

  it('requires explicit store read access before granting inventory visibility', () => {
    expect(() => normalizeEcommerceStaffCapabilities(['inventory:read'])).toThrow();
    expect(normalizeEcommerceStaffCapabilities(['inventory:read', 'store:read'])).toEqual(['store:read', 'inventory:read']);
  });
});

it.each([
  [null, 'in_stock'], ['INSUFFICIENT', 'out_of_stock'], ['SHADOW', 'unknown'],
  ['NOT_ENROLLED', 'unknown'], ['TRACKING_REQUIRED', 'unknown'], ['SUSPENDED', 'unavailable'],
  ['BALANCE_CONFLICT', 'unavailable'], ['UNIT_MISMATCH', 'unavailable'],
] as const)('publishes only the variant and coarse status for %s', (reasonCode, availability) => {
  const raw = { variantId: id, reasonCode, productId: '14', locationId: id, heldMillis: '2500' };
  expect(publicAvailability(raw)).toEqual({ variantId: id, availability });
});
