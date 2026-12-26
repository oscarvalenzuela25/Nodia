import { createHash } from 'node:crypto';
import { isUUID } from 'class-validator';
import { ecommerceError } from '../ecommerce-errors.js';

export const maxLineUnits = 99;
export const maxCartLines = 50;
export const maxCartUnits = 500;

export interface QuoteLine {
  variantId: string;
  productId: string;
  locationId: string;
  quantity: number;
  unitBaseMinor: string;
  unitEffectiveMinor: string;
}

export interface Destination {
  countryCode: string;
  regionCode: string;
  communeCode: string;
}

export type QuoteDelivery =
  | { kind: 'shipping'; address: Destination }
  | { kind: 'pickup'; pickupPointId: string };

interface TimeWindow {
  startTime: string;
  endTime: string;
}

interface Method extends TimeWindow {
  id: string;
  feeMinor: string;
  minDays: number;
  maxDays: number;
}

export interface DeliveryConfig {
  currency: 'CLP';
  locationId: string;
  timeZone: string;
  businessDates: string[];
  cutoff: string;
  zones: (Method & {
    countryCode: string;
    regionCode: string;
    communeCodes: string[];
    excludedVariantIds: string[];
    carrierHandoff?: TimeWindow;
  })[];
  pickup: (Method & { instructions: string }) | null;
}

export interface TaxConfig {
  currency: 'CLP';
  priceMode: 'included';
  rounding: 'half_up_per_line';
  validationRef: string;
  fiscalModel: string;
  deliveryTaxBps: number;
  classes: { code: string; rateBps: number; variantIds: string[] }[];
}

const clock = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
const region = /^[A-Z0-9-]{1,16}$/;
const label = /^[a-zA-Z0-9_-]{1,40}$/;
const amount = /^(?:0|[1-9]\d{0,17})$/;
const uuid = (id: string) => isUUID(id) && id === id.toLowerCase();
const dateOnly = (date: string) => /^[1-9]\d{3}-\d\d-\d\d$/.test(date)
  && Number.isFinite(Date.parse(date)) && new Date(date).toISOString().slice(0, 10) === date;

function invalid(kind: 'delivery' | 'tax', field: string): never {
  const key = 'invalid_' + kind + '_config';
  throw ecommerceError(400, key.toUpperCase(), key, { [field]: 'business:ecommerce.invalid_input' });
}

function configReader(kind: 'delivery' | 'tax') {
  return {
    object(raw: unknown, fields: string[], path = 'config', optional: string[] = []): Record<string, unknown> {
      if (!raw || typeof raw !== 'object' || Array.isArray(raw)) invalid(kind, path);
      if (Object.keys(raw).some(field => !fields.includes(field) && !optional.includes(field))) invalid(kind, path);
      const missing = fields.find(field => !Object.hasOwn(raw, field));
      if (missing) invalid(kind, path + '.' + missing);
      return Object.fromEntries(Object.entries(raw));
    },
    text(value: unknown, path: string, valid: RegExp | number | ((v: string) => boolean)): string {
      if (typeof value !== 'string' || !value.length || value.trim() !== value
        || /[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/u.test(value)) invalid(kind, path);
      if (typeof valid === 'number' && value.length > valid) invalid(kind, path);
      if (typeof valid === 'function' && !valid(value)) invalid(kind, path);
      if (valid instanceof RegExp && !valid.test(value)) invalid(kind, path);
      return value;
    },
    list(value: unknown, path: string, min: number, max: number): unknown[] {
      if (!Array.isArray(value) || value.length < min || value.length > max) invalid(kind, path);
      return value;
    },
    unique(items: string[], path: string) {
      if (new Set(items).size !== items.length) invalid(kind, path);
      return items;
    },
    integer(value: unknown, path: string, min: number, max: number): number {
      if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < min || value > max) invalid(kind, path);
      return value;
    },
  };
}

export function validateTaxConfig(raw: unknown): TaxConfig {
  const read = configReader('tax');
  const value = read.object(raw, [
    'currency', 'priceMode', 'rounding', 'validationRef', 'fiscalModel', 'deliveryTaxBps', 'classes',
  ]);
  if (value.currency !== 'CLP') invalid('tax', 'currency');
  if (value.priceMode !== 'included') invalid('tax', 'priceMode');
  if (value.rounding !== 'half_up_per_line') invalid('tax', 'rounding');
  const classes = read.list(value.classes, 'classes', 1, 50).map((entry, i) => {
    const path = 'classes.' + i;
    const item = read.object(entry, ['code', 'rateBps', 'variantIds'], path);
    const variantIds = read.list(item.variantIds, path + '.variantIds', 1, 500)
      .map(id => read.text(id, path + '.variantIds', uuid));
    return {
      code: read.text(item.code, path + '.code', label),
      rateBps: read.integer(item.rateBps, path + '.rateBps', 0, 10000),
      variantIds,
    };
  });
  read.unique(classes.map(item => item.code), 'classes');
  const ids = classes.flatMap(item => item.variantIds);
  if (ids.length > 1000) invalid('tax', 'classes');
  read.unique(ids, 'classes');
  return {
    currency: value.currency, priceMode: value.priceMode, rounding: value.rounding,
    validationRef: read.text(value.validationRef, 'validationRef', 160),
    fiscalModel: read.text(value.fiscalModel, 'fiscalModel', label),
    deliveryTaxBps: read.integer(value.deliveryTaxBps, 'deliveryTaxBps', 0, 10000),
    classes,
  };
}

export function validateDeliveryConfig(raw: unknown): DeliveryConfig {
  const read = configReader('delivery');
  const value = read.object(raw, ['currency', 'locationId', 'timeZone', 'businessDates', 'cutoff', 'zones', 'pickup']);
  if (value.currency !== 'CLP') invalid('delivery', 'currency');
  const timeZone = read.text(value.timeZone, 'timeZone', 64);
  if (/^[+-]/.test(timeZone)) invalid('delivery', 'timeZone');
  try {
    new Intl.DateTimeFormat('en', { timeZone });
  } catch {
    invalid('delivery', 'timeZone');
  }
  const businessDates = read.list(value.businessDates, 'businessDates', 1, 730)
    .map(date => read.text(date, 'businessDates', dateOnly));
  if (businessDates.some((date, i) => i && date <= businessDates[i - 1])) invalid('delivery', 'businessDates');

  const fields = ['id', 'feeMinor', 'minDays', 'maxDays', 'startTime', 'endTime'];
  function timeWindow(item: Record<string, unknown>, path: string): TimeWindow {
    const startTime = read.text(item.startTime, path + '.startTime', clock);
    const endTime = read.text(item.endTime, path + '.endTime', clock);
    if (endTime <= startTime) invalid('delivery', path + '.endTime');
    return { startTime, endTime };
  }
  function method(item: Record<string, unknown>, path: string): Method {
    const minDays = read.integer(item.minDays, path + '.minDays', 1, 365);
    const window = timeWindow(item, path);
    return {
      id: read.text(item.id, path + '.id', uuid),
      feeMinor: read.text(item.feeMinor, path + '.feeMinor', amount),
      minDays, maxDays: read.integer(item.maxDays, path + '.maxDays', minDays, 365),
      ...window,
    };
  }
  const point = value.pickup === null ? null : read.object(value.pickup, [...fields, 'instructions'], 'pickup');
  const pickup = point && {
    ...method(point, 'pickup'), instructions: read.text(point.instructions, 'pickup.instructions', 300),
  };
  const destinations = new Set<string>();
  let exclusions = 0;
  const zones = read.list(value.zones, 'zones', pickup ? 0 : 1, 100).map((entry, i) => {
    const path = 'zones.' + i;
    const zone = read.object(entry, [...fields, 'countryCode', 'regionCode', 'communeCodes', 'excludedVariantIds'],
      path, ['carrierHandoff']);
    const countryCode = read.text(zone.countryCode, path + '.countryCode', /^CL$/);
    const regionCode = read.text(zone.regionCode, path + '.regionCode', region);
    const communeCodes = read.list(zone.communeCodes, path + '.communeCodes', 1, 100)
      .map(code => read.text(code, path + '.communeCodes', region));
    for (const code of communeCodes) {
      const key = [countryCode, regionCode, code].join('/');
      if (destinations.has(key)) invalid('delivery', path + '.communeCodes');
      destinations.add(key);
    }
    const excludedVariantIds = read.list(zone.excludedVariantIds, path + '.excludedVariantIds', 0, 500)
      .map(id => read.text(id, path + '.excludedVariantIds', uuid));
    exclusions += excludedVariantIds.length;
    if (exclusions > 1000) invalid('delivery', path + '.excludedVariantIds');
    read.unique(excludedVariantIds, path + '.excludedVariantIds');
    const handoffPath = path + '.carrierHandoff';
    const carrierHandoff = Object.hasOwn(zone, 'carrierHandoff')
      ? timeWindow(read.object(zone.carrierHandoff, ['startTime', 'endTime'], handoffPath), handoffPath)
      : undefined;
    return {
      ...method(zone, path), countryCode, regionCode, communeCodes, excludedVariantIds,
      ...(carrierHandoff && { carrierHandoff }),
    };
  });
  read.unique([...zones.map(zone => zone.id), ...(pickup ? [pickup.id] : [])], 'zones');
  return {
    currency: value.currency, locationId: read.text(value.locationId, 'locationId', uuid),
    timeZone, businessDates, cutoff: read.text(value.cutoff, 'cutoff', clock), zones, pickup,
  };
}

function calendar(config: DeliveryConfig, now: Date) {
  const formatter = new Intl.DateTimeFormat('en-GB', {
    timeZone: config.timeZone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit',
  });
  function local(instant: number) {
    const { year, month, day, hour, minute } = Object.fromEntries(
      formatter.formatToParts(instant).map(part => [part.type, part.value]),
    );
    return { date: [year, month, day].join('-'), time: hour + ':' + minute };
  }
  // Resolve the civil time under the offsets on both sides of a possible DST
  // transition. Reject a skipped or repeated local instant instead of guessing.
  function utc(date: string, time: string) {
    const wall = Date.parse(date + 'T' + time + 'Z');
    const matches = new Set<number>();
    for (const reference of [wall - 86400000, wall, wall + 86400000]) {
      const observed = local(reference);
      const instant = wall - (Date.parse(observed.date + 'T' + observed.time + 'Z') - reference);
      const check = local(instant);
      if (check.date === date && check.time === time) matches.add(instant);
    }
    return matches.size === 1 ? new Date([...matches][0]).toISOString() : null;
  }
  const today = local(now.getTime());
  const dates = config.businessDates;
  const start = dates.findIndex(date => date > today.date || (date === today.date && today.time < config.cutoff));
  return ({ minDays, maxDays, startTime, endTime }: Method) => {
    if (start < 0 || start + maxDays >= dates.length) return null;
    const startDate = dates[start + minDays];
    const endDate = dates[start + maxDays];
    const startsAt = utc(startDate, startTime);
    const endsAt = utc(endDate, endTime);
    if (!startsAt || !endsAt || startsAt >= endsAt) return null;
    return {
      timeZone: config.timeZone, processingDate: dates[start], minDays, maxDays, dayUnit: 'business' as const,
      startDate, endDate, startTime, endTime, startsAt, endsAt,
    };
  };
}

type PromiseWindow = NonNullable<ReturnType<ReturnType<typeof calendar>>>;
export interface DeliveryOption {
  deliveryOptionId: string;
  currency: 'CLP';
  kind: 'shipping' | 'pickup';
  feeMinor: string;
  promise: PromiseWindow;
  pickupPointId?: string;
  instructions?: string;
}

type ShippingStatus = 'available' | 'destination_required' | 'uncovered' | 'restricted' | 'calendar_unavailable';

function optionId(inputs: unknown[]) {
  // Custom name-based UUIDv8. An ID selected before a change of terms cannot
  // silently authorize a different charge or delivery window.
  const bytes = createHash('sha256').update(JSON.stringify(inputs)).digest().subarray(0, 16);
  bytes[6] = (bytes[6] & 0x0f) | 0x80;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = bytes.toString('hex');
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join('-');
}

function checkCart(lines: readonly QuoteLine[], locationId: string) {
  if (!lines.length || lines.length > maxCartLines
    || lines.some(line => line.locationId !== locationId || !Number.isInteger(line.quantity)
      || line.quantity < 1 || line.quantity > maxLineUnits)
    || new Set(lines.map(line => line.variantId)).size !== lines.length
    || lines.reduce((units, line) => units + line.quantity, 0) > maxCartUnits) {
    throw ecommerceError(409, 'INVALID_CART', 'invalid_cart');
  }
}

export function deliveryOptions(config: DeliveryConfig, lines: readonly QuoteLine[], now: Date,
  destination: Destination | undefined, revisionId: string) {
  checkCart(lines, config.locationId);
  const windowFor = calendar(config, now);
  const options: DeliveryOption[] = [];
  const { currency, pickup } = config;
  const binding = [revisionId, currency, config.locationId];
  if (pickup) {
    const promise = windowFor(pickup);
    if (promise) {
      const { id, feeMinor, instructions } = pickup;
      options.push({
        deliveryOptionId: optionId([...binding, 'pickup', id, feeMinor, instructions, promise]),
        kind: 'pickup', pickupPointId: id, currency, instructions, feeMinor, promise,
      });
    }
  }
  const result = (shippingStatus: ShippingStatus) => ({ options, shippingStatus });
  if (!destination) return result('destination_required');
  const { countryCode, regionCode, communeCode } = destination;
  const zone = config.zones.find(item => item.countryCode === countryCode && item.regionCode === regionCode
    && item.communeCodes.includes(communeCode));
  if (!zone) return result('uncovered');
  const excluded = new Set(zone.excludedVariantIds);
  if (lines.some(line => excluded.has(line.variantId))) return result('restricted');
  const promise = windowFor(zone);
  if (!promise) return result('calendar_unavailable');
  const { feeMinor, id } = zone;
  options.push({
    deliveryOptionId: optionId([...binding, 'shipping', id, countryCode, regionCode, communeCode, feeMinor, promise]),
    kind: 'shipping', currency, feeMinor, promise,
  });
  return result('available');
}

function money(value: string) {
  if (typeof value !== 'string' || !amount.test(value)) throw ecommerceError(409, 'INVALID_CART', 'invalid_cart');
  return BigInt(value);
}

function includedTax(gross: bigint, bps: number) {
  const rate = BigInt(bps);
  const divisor = 10000n + rate;
  return (gross * rate + divisor / 2n) / divisor;
}

// Only the internal review of a stored destination may request a new option.
// No value supplied in a JSON quote request can bypass the exact option ID.
export const refreshDeliveryOption = Symbol('refreshDeliveryOption');

export function calculateQuote(config: DeliveryConfig, tax: TaxConfig, lines: readonly QuoteLine[], now: Date,
  deliveryOptionId: string | typeof refreshDeliveryOption, delivery: QuoteDelivery, revisionId: string) {
  const { options } = deliveryOptions(config, lines, now,
    delivery.kind === 'shipping' ? delivery.address : undefined, revisionId);
  const selected = options.find(option => option.kind === delivery.kind
    && (deliveryOptionId === refreshDeliveryOption || option.deliveryOptionId === deliveryOptionId));
  if (!selected || (delivery.kind === 'pickup' && delivery.pickupPointId !== selected.pickupPointId)) {
    throw ecommerceError(409, 'DELIVERY_OPTION_UNAVAILABLE', 'delivery_option_unavailable');
  }
  const classes = new Map(tax.classes.flatMap(item => item.variantIds.map(id => [id, item] as const)));
  const shipping = money(selected.feeMinor);
  const freightTax = includedTax(shipping, tax.deliveryTaxBps);
  let subtotal = 0n, discount = 0n, taxes = freightTax;
  const quoted = lines.map(({ variantId, quantity, unitBaseMinor, unitEffectiveMinor }) => {
    const rule = classes.get(variantId);
    if (!rule) throw ecommerceError(409, 'TAX_CLASS_REQUIRED', 'tax_class_required');
    const units = BigInt(quantity);
    const base = money(unitBaseMinor) * units;
    const gross = money(unitEffectiveMinor) * units;
    if (gross > base) throw ecommerceError(409, 'INVALID_CART', 'invalid_cart');
    const lineTax = includedTax(gross, rule.rateBps);
    const each = lineTax / units;
    const remainder = Number(lineTax % units);
    const unitTaxMinor = Array.from({ length: quantity }, (_, i) => String(each + (i < remainder ? 1n : 0n)));
    subtotal += base;
    discount += base - gross;
    taxes += lineTax;
    return {
      variantId, quantity, unitBaseMinor, unitEffectiveMinor, discountMinor: String(base - gross),
      netMinor: String(gross - lineTax), taxMinor: String(lineTax), totalMinor: String(gross),
      taxClass: rule.code, rateBps: rule.rateBps, unitTaxMinor,
    };
  });
  const gross = subtotal - discount + shipping;
  if (!gross || !amount.test(String(subtotal)) || !amount.test(String(gross))) {
    throw ecommerceError(409, 'QUOTE_TOTAL_INVALID', 'quote_total_invalid');
  }
  return {
    lines: quoted,
    delivery: { ...selected, rateBps: tax.deliveryTaxBps, netMinor: String(shipping - freightTax), taxMinor: String(freightTax) },
    totals: {
      currency: config.currency, subtotalMinor: String(subtotal), discountMinor: String(discount),
      shippingMinor: String(shipping), netMinor: String(gross - taxes), taxMinor: String(taxes), totalMinor: String(gross),
    },
  };
}
