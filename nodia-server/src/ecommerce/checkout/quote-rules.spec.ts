import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import {
  calculateQuote, deliveryOptions, maxCartLines, maxLineUnits, validateDeliveryConfig, validateTaxConfig,
  type DeliveryConfig, type QuoteLine, type TaxConfig,
} from './quote-rules.js';

const locationId = randomUUID();
const line: QuoteLine = {
  variantId: randomUUID(), productId: '1', locationId, quantity: 3, unitBaseMinor: '14990', unitEffectiveMinor: '14990',
};
const zone = {
  id: randomUUID(), countryCode: 'CL', regionCode: 'R1', communeCodes: ['C1', 'C2'], feeMinor: '2990',
  minDays: 2, maxDays: 4, startTime: '09:00', endTime: '18:00', excludedVariantIds: [],
};
const carrierHandoff = { startTime: '06:00', endTime: '08:00' };
const pickup = {
  id: randomUUID(), instructions: 'Collect with code', feeMinor: '0',
  minDays: 1, maxDays: 1, startTime: '10:00', endTime: '17:00',
};
const config: DeliveryConfig = {
  currency: 'CLP', locationId, timeZone: 'America/Santiago', cutoff: '12:00',
  businessDates: ['2026-12-11', '2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18'],
  zones: [zone], pickup,
};
const tax: TaxConfig = {
  currency: 'CLP', fiscalModel: 'verified_voucher', priceMode: 'included', rounding: 'half_up_per_line',
  validationRef: 'test-review', deliveryTaxBps: 1900,
  classes: [{ code: 'standard', rateBps: 1900, variantIds: [line.variantId] }],
};
const now = new Date('2026-12-11T14:59:59Z');
const revision = randomUUID();
const address = { countryCode: 'CL', regionCode: 'R1', communeCode: 'C1', street: 'Private street', houseNumber: '478' };
const shipping = { kind: 'shipping' as const, address };
const collecting = { kind: 'pickup' as const, pickupPointId: pickup.id };
const choices = deliveryOptions(config, [line], now, address, revision).options;
const shippingId = choices.find(item => item.kind === 'shipping')!.deliveryOptionId;
const pickupId = choices.find(item => item.kind === 'pickup')!.deliveryOptionId;

describe('checkout configuration validation', () => {
  it('uses explicit CLP rates, distinct destinations and unambiguous calendar rules', () => {
    expect(validateDeliveryConfig(config)).toEqual(config);
    for (const changes of [
      { currency: 'USD' }, { cutoff: '24:00' }, { timeZone: 'invalid/zone' },
      { businessDates: ['2026-02-29'] }, { businessDates: ['2026-12-15', '2026-12-14'] },
      { pickup: null, zones: [] }, { zones: [zone, { ...zone, id: randomUUID(), communeCodes: ['C2'] }] },
      { zones: [{ ...zone, feeMinor: null }] }, { zones: [{ ...zone, feeMinor: '0123' }] },
      { zones: [{ ...zone, maxDays: 1 }] }, { pickup: { ...pickup, street: 'extra' } },
    ]) expect(() => validateDeliveryConfig({ ...config, ...changes })).toThrow();
  });

  it('retains an optional carrier handoff when reading a stored delivery configuration', () => {
    const configured = { ...config, zones: [{ ...zone, carrierHandoff }] };
    const stored: unknown = JSON.parse(JSON.stringify(configured));
    expect(validateDeliveryConfig(stored)).toEqual(configured);
    expect(validateDeliveryConfig(config).zones[0]).not.toHaveProperty('carrierHandoff');
  });

  it.each([
    { handoff: null, field: 'carrierHandoff' },
    { handoff: { startTime: '06:00' }, field: 'carrierHandoff.endTime' },
    { handoff: { ...carrierHandoff, startTime: '6:00' }, field: 'carrierHandoff.startTime' },
    { handoff: { ...carrierHandoff, endTime: '24:00' }, field: 'carrierHandoff.endTime' },
    { handoff: { ...carrierHandoff, endTime: '05:00' }, field: 'carrierHandoff.endTime' },
    { handoff: { ...carrierHandoff, endTime: '06:00' }, field: 'carrierHandoff.endTime' },
  ])('rejects invalid carrier handoff $handoff', ({ handoff, field }) => {
    expect(() => validateDeliveryConfig({ ...config, zones: [{ ...zone, carrierHandoff: handoff }] }))
      .toThrow(expect.objectContaining({ response: expect.objectContaining({
        code: 'INVALID_DELIVERY_CONFIG', fields: { [`zones.0.${field}`]: 'business:ecommerce.invalid_input' },
      }) }));
  });

  it('rejects incomplete rates or two competing classes for the same variant', () => {
    expect(validateTaxConfig(tax)).toEqual(tax);
    for (const changes of [
      { priceMode: 'excluded' }, { deliveryTaxBps: null }, { rounding: 'per_order' },
      { classes: [...tax.classes, { ...tax.classes[0], code: 'exempt', rateBps: 0 }] },
      { classes: [{ ...tax.classes[0], rateBps: -1 }] }, { classes: [{ ...tax.classes[0], rateBps: 0.5 }] },
    ]) expect(() => validateTaxConfig({ ...tax, ...changes })).toThrow();
  });
});

describe('delivery choices', () => {
  it('keeps the carrier handoff out of customer delivery options and quotes', () => {
    const rules = validateDeliveryConfig({ ...config, zones: [{ ...zone, carrierHandoff }] });
    expect(deliveryOptions(rules, [line], now, address, revision).options).toEqual(choices);
    expect(calculateQuote(rules, tax, [line], now, shippingId, shipping, revision))
      .toEqual(calculateQuote(config, tax, [line], now, shippingId, shipping, revision));
  });

  it('uses the processing date in store time, closed business days and exclusive local cutoffs', () => {
    expect(choices.find(item => item.kind === 'shipping')?.promise).toMatchObject({
      processingDate: '2026-12-11', startDate: '2026-12-15', endDate: '2026-12-17',
      startsAt: '2026-12-15T12:00:00.000Z', endsAt: '2026-12-17T21:00:00.000Z',
    });
    const after = new Date('2026-12-11T15:00:00Z');
    const later = deliveryOptions(config, [line], after, address, revision);
    expect(later.options.find(item => item.kind === 'shipping')?.promise).toMatchObject({
      processingDate: '2026-12-14', startDate: '2026-12-16', endDate: '2026-12-18',
    });
    expect(() => calculateQuote(config, tax, [line], after, shippingId, shipping, revision)).toThrow();
    expect(deliveryOptions(config, [line], new Date('2026-12-18T15:00Z'), address, revision))
      .toEqual({ options: [], shippingStatus: 'calendar_unavailable' });
  });

  it.each([
    ['2026-03-07', '2026-03-08', '02:30'],
    ['2026-10-31', '2026-11-01', '01:30'],
  ])('withholds windows with missing or repeated wall times on %s / %s', (date, next, startTime) => {
    const rules = { ...config, timeZone: 'America/New_York', businessDates: [date, next], pickup: { ...pickup, startTime } };
    expect(deliveryOptions(rules, [line], new Date(date + 'T15:00Z'), undefined, revision).options).toEqual([]);
  });

  it('separates uncovered, absent and restricted destinations from free pickup', () => {
    expect(deliveryOptions(config, [line], now, undefined, revision).shippingStatus).toBe('destination_required');
    for (const changes of [{ countryCode: 'AR' }, { regionCode: 'R2' }, { communeCode: 'C3' }]) {
      const result = deliveryOptions(config, [line], now, { ...address, ...changes }, revision);
      expect(result.shippingStatus).toBe('uncovered');
      expect(result.options).toEqual([expect.objectContaining({ kind: 'pickup', feeMinor: '0' })]);
    }
    const rules = { ...config, pickup: null, zones: [{ ...zone, excludedVariantIds: [line.variantId] }] };
    expect(deliveryOptions(rules, [line], now, address, revision)).toEqual({ options: [], shippingStatus: 'restricted' });
  });

  it('binds the price, revision, commune and pickup point and excludes private fields', () => {
    const changed = { ...config, zones: [{ ...zone, feeMinor: '2991' }] };
    expect(() => calculateQuote(changed, tax, [line], now, shippingId, shipping, revision)).toThrow();
    expect(() => calculateQuote(config, tax, [line], now, shippingId, shipping, randomUUID())).toThrow();
    expect(() => calculateQuote(config, tax, [line], now, shippingId,
      { ...shipping, address: { ...address, communeCode: 'C2' } }, revision)).toThrow();
    expect(() => calculateQuote(config, tax, [line], now, pickupId,
      { ...collecting, pickupPointId: randomUUID() }, revision)).toThrow();
    const destination = { ...address, street: 'Another street' };
    expect(deliveryOptions(config, [line], now, destination, revision).options).toEqual(choices);
    expect(JSON.stringify(calculateQuote(config, tax, [line], now, shippingId, shipping, revision)))
      .not.toContain(address.street);
  });

  it('enforces distinct variants, one location and bounded positive cart quantities', () => {
    const many = (n: number, quantity: number) => Array.from({ length: n }, () => ({ ...line, variantId: randomUUID(), quantity }));
    for (const lines of [[], [line, line], [{ ...line, locationId: randomUUID() }], [{ ...line, quantity: 0.5 }],
      [{ ...line, quantity: maxLineUnits + 1 }], many(maxCartLines + 1, 1), many(6, maxLineUnits)]) {
      expect(() => deliveryOptions(config, lines, now, address, revision)).toThrow();
    }
  });
});

describe('reproducible CLP breakdown', () => {
  it('allocates remaining tax pesos by unit ordinal and keeps freight separate', () => {
    const quote = calculateQuote(config, tax, [line], now, shippingId, shipping, revision);
    expect(quote.lines[0].unitTaxMinor).toEqual(['2394', '2393', '2393']);
    expect(quote.delivery).toMatchObject({ feeMinor: '2990', taxMinor: '477', netMinor: '2513' });
    expect(quote.totals).toEqual({
      currency: 'CLP', subtotalMinor: '44970', discountMinor: '0', shippingMinor: '2990',
      netMinor: '40303', taxMinor: '7657', totalMinor: '47960',
    });
  });

  it('discounts before calculating included tax on each line and freight independently', () => {
    const bread = { ...line, quantity: 1, unitBaseMinor: '2290', unitEffectiveMinor: '2290' };
    const milk = { ...line, productId: '2', variantId: randomUUID(), unitBaseMinor: '1490', unitEffectiveMinor: '1290' };
    const rules = { ...config, zones: [{ ...zone, feeMinor: '1990' }] };
    const policy = { ...tax, classes: [{ ...tax.classes[0], variantIds: [line.variantId, milk.variantId] }] };
    const items = [bread, milk];
    const { options } = deliveryOptions(rules, items, now, address, revision);
    const id = options.find(item => item.kind === 'shipping')!.deliveryOptionId;
    const quote = calculateQuote(rules, policy, items, now, id, shipping, revision);
    expect(quote.totals).toEqual({
      currency: 'CLP', subtotalMinor: '6760', discountMinor: '600', shippingMinor: '1990',
      netMinor: '6848', taxMinor: '1302', totalMinor: '8150',
    });
    expect(() => calculateQuote(rules, tax, items, now, id, shipping, revision)).toThrow();
  });

  it('distinguishes free items, exempt lines, invalid amounts and zero-value checkout', () => {
    const free = { ...line, unitEffectiveMinor: '0' };
    const exempt = { ...tax, classes: [{ ...tax.classes[0], rateBps: 0 }] };
    expect(calculateQuote(config, exempt, [line], now, pickupId, collecting, revision).totals.taxMinor).toBe('0');
    expect(calculateQuote(config, tax, [free], now, shippingId, shipping, revision).totals.totalMinor).toBe('2990');
    for (const item of [free, { ...line, unitEffectiveMinor: '1.0' }, { ...line, unitEffectiveMinor: '15000' }]) {
      expect(() => calculateQuote(config, tax, [item], now, pickupId, collecting, revision)).toThrow();
    }
  });

  it('does not lose pesos beyond Number.MAX_SAFE_INTEGER and refuses totals over numeric(18,0)', () => {
    const rules = { ...config, zones: [{ ...zone, feeMinor: '9007199254740993' }] };
    const fee = deliveryOptions(rules, [line], now, address, revision).options.find(item => item.kind === 'shipping')!;
    expect(calculateQuote(rules, tax, [line], now, fee.deliveryOptionId, shipping, revision).totals.totalMinor)
      .toBe('9007199254785963');
    const limit = { ...config, zones: [{ ...zone, feeMinor: '999999999999999999' }] };
    const high = deliveryOptions(limit, [line], now, address, revision).options.find(item => item.kind === 'shipping')!;
    expect(() => calculateQuote(limit, tax, [line], now, high.deliveryOptionId, shipping, revision)).toThrow();
  });
});
