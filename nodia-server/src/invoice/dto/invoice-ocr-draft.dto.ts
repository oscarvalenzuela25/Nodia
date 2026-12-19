import { BadRequestException, PayloadTooLargeException } from '@nestjs/common';
import { Ajv2020 } from 'ajv/dist/2020.js';
import type { AnySchemaObject, ValidateFunction } from 'ajv';
import {
  assertCashFields,
  CASH_UUID_PATTERN,
  isCashText,
  normalizeCashUuid,
  normalizeCashVersion,
} from '../../business-cash/policies/cash-category.policy.js';
import { PRODUCT_MEASUREMENT_UNITS } from '../../product/product-measurement-unit.js';

export const MAX_OCR_DRAFT_BYTES = 2 * 1024 * 1024;
export const INVALID_OCR_DRAFT = 'business:cash_invalid_command';
const invalid = (): never => {
  throw new BadRequestException(INVALID_OCR_DRAFT);
};

const nullable = (schema: AnySchemaObject): AnySchemaObject => ({
  anyOf: [schema, { type: 'null' }],
});
const object = (
  properties: Record<string, AnySchemaObject>,
  required: string[] = [],
): AnySchemaObject => ({ type: 'object', additionalProperties: false, properties, required });
const str = (maxLength = 1024): AnySchemaObject => ({
  type: 'string', maxLength, format: 'cash-text',
});
const strNull = nullable(str());
const id = { type: 'string', pattern: '^[1-9][0-9]{0,18}$' };
const uuid = { type: 'string', format: 'cash-uuid' };
const legacyDraftRowKey = /^legacy-(0|[1-9]\d{0,3})$/;
const isDraftRowKey = (value: string) =>
  CASH_UUID_PATTERN.test(value) || legacyDraftRowKey.test(value);
const number = { type: 'number' };
const bool = { type: 'boolean' };
const price = { type: 'integer', minimum: Number.MIN_SAFE_INTEGER, maximum: Number.MAX_SAFE_INTEGER };
const version = { type: 'integer', minimum: 1, maximum: 2147483647 };
const priceNames = ['cost_price', 'cost_price_tax', 'sale_price'];
const prices = { cost_price: nullable(price), cost_price_tax: nullable(price), sale_price: nullable(price) };
const priceFields = { type: 'array', maxItems: 3, items: { enum: priceNames } };
const scopedPriceRule = { enum: ['session', 'permanent'] };
const division = object({ divisor: number, fields: priceFields }, ['divisor', 'fields']);
const options = {
  barcode: strNull,
  measurement_unit: { enum: PRODUCT_MEASUREMENT_UNITS },
  provider_id: nullable(id),
  offer_price: nullable(price),
  is_offer_enabled: bool,
  providerName: str(),
};
const matchingFields = [
  'code', 'name', 'alias', 'barcode', 'measurement_unit', 'provider_id',
  ...priceNames, 'offer_price', 'is_offer_enabled', 'is_active', 'is_publish',
];
const rowSchema = object({
  ...options,
  ...prices,
  row_key: { type: 'string', format: 'draft-row-key' },
  id,
  code: str(),
  invoice_code: str(),
  name: str(),
  alias: strNull,
  alias_reviewed: bool,
  quantity: nullable(number),
  version,
  is_active: bool,
  isUpdate: bool,
  isLocked: bool,
  is_publish: bool,
  manual_match: object({
    product_id: id, business_id: uuid, expected_version: version,
    fields: { type: 'array', items: { enum: matchingFields }, maxItems: matchingFields.length },
  }, ['product_id', 'business_id', 'expected_version', 'fields']),
  publication: object({
    productId: id, businessId: uuid, value: bool, version,
  }, ['productId', 'businessId', 'value', 'version']),
  stockReview: object({
    observedTracking: bool, observedBalance: nullable(number), observedAllowZeroSales: bool,
    allowZeroSales: bool, tracking: bool, mode: { enum: ['add', 'replace'] },
    quantity: str(64), savedMultiplier: number,
    multiplierOverride: object({ value: number, remember: bool }, ['value', 'remember']),
  }, ['observedTracking', 'observedBalance', 'observedAllowZeroSales', 'allowZeroSales', 'tracking', 'mode']),
  priceUpdate: nullable(object({
    rule: object({
      target_product_id: id, fields: priceFields, divisor: number, target_expected_version: version,
      rule_scope: scopedPriceRule, divisor_scope: scopedPriceRule,
    }, ['target_product_id', 'fields', 'divisor', 'target_expected_version', 'rule_scope', 'divisor_scope']),
    target: object({ ...prices, name: str(), barcode: strNull }, ['name', ...priceNames]),
    reviewedSource: str(4096),
  }, ['rule', 'target', 'reviewedSource'])),
  priceDivision: object({ divisor: number, base: object(prices) }, ['divisor', 'base']),
  savedPriceDivision: division,
  priceDivisionNeedsReview: bool,
  rememberPriceDivision: bool,
  ocrPriceDivisionUpdate: nullable(division),
  priceSourceBeforeMatch: object(prices, priceNames),
  catalogOptions: object(options),
  historicalProduct: object({
    ...prices, id, code: strNull, name: str(), alias: strNull, controlledStock: number, created_at: str(64),
  }, ['code', 'name', ...priceNames]),
}, ['code', 'name', ...priceNames, 'quantity', 'is_active', 'isUpdate']);

export type InvoiceOcrDraftRow = Record<string, unknown> & { row_key?: string };

export function normalizeOcrDraftRowKey(value: unknown): string {
  if (typeof value !== 'string' || !isDraftRowKey(value)) return invalid();
  return value;
}

export function ocrDraftRowKey(row: InvoiceOcrDraftRow, index: number): string {
  return row.row_key ?? `legacy-${index}`;
}

export interface InvoiceOcrDraftSnapshot {
  schema_version: 1;
  provider: { id: string; name?: string; tax: number | null };
  invoice_code: string;
  invoice_total_amount: number | null;
  invoice_issue_date: string;
  category: { id: string; name: string; is_active: boolean } | null;
  reviewed_price_rules: string | null;
  rows: InvoiceOcrDraftRow[];
}

const snapshotFields = {
  schema_version: { type: 'integer', const: 1 },
  provider: object({ id, name: str(), tax: nullable(number) }, ['id', 'tax']),
  invoice_code: str(),
  invoice_total_amount: nullable(number),
  invoice_issue_date: str(32),
  category: nullable(object({ id, name: str(), is_active: bool }, ['id', 'name', 'is_active'])),
  reviewed_price_rules: nullable(str(MAX_OCR_DRAFT_BYTES)),
  rows: { type: 'array', maxItems: 5000, items: rowSchema },
};
const validateSnapshot: ValidateFunction<InvoiceOcrDraftSnapshot> = new Ajv2020({ strict: true })
  .addFormat('cash-text', isCashText)
  .addFormat('cash-uuid', CASH_UUID_PATTERN)
  .addFormat('draft-row-key', isDraftRowKey)
  .compile<InvoiceOcrDraftSnapshot>(object(snapshotFields, Object.keys(snapshotFields)));

function readSnapshot(snapshot: unknown): InvoiceOcrDraftSnapshot {
  if (!validateSnapshot(snapshot)) return invalid();
  if (new Set(snapshot.rows.map(ocrDraftRowKey)).size !== snapshot.rows.length) return invalid();
  if (Buffer.byteLength(JSON.stringify(snapshot)) > MAX_OCR_DRAFT_BYTES)
    throw new PayloadTooLargeException(INVALID_OCR_DRAFT);
  return snapshot;
}

export function parseCreateOcrDraft(command: unknown) {
  if (typeof command !== 'string' || command.includes('\uFFFD')) return invalid();
  if (Buffer.byteLength(command) > MAX_OCR_DRAFT_BYTES)
    throw new PayloadTooLargeException(INVALID_OCR_DRAFT);
  let value: unknown;
  try {
    value = JSON.parse(command) as unknown;
  } catch {
    return invalid();
  }
  assertCashFields(value, ['request_key', 'name', 'snapshot']);
  if (typeof value.name !== 'string' || !isCashText(value.name)) return invalid();
  const name = value.name.trim();
  if (!name || [...name].length > 100) return invalid();
  return { requestKey: normalizeCashUuid(value.request_key), name, snapshot: readSnapshot(value.snapshot) };
}

export function parseUpdateOcrDraft(value: unknown) {
  assertCashFields(value, ['request_key', 'version', 'snapshot']);
  return {
    requestKey: normalizeCashUuid(value.request_key),
    version: normalizeCashVersion(value.version),
    snapshot: readSnapshot(value.snapshot),
  };
}

export function parseOcrDraftVersion(value: unknown) {
  if (typeof value !== 'string' || !/^[1-9]\d{0,9}$/.test(value)) return invalid();
  return normalizeCashVersion(Number(value));
}

export function parseOcrDraftPage(value: unknown) {
  assertCashFields(value, ['search', 'page', 'limit']);
  const pageNumber = (raw: unknown, fallback: number, maximum: number) => {
    if (raw === undefined) return fallback;
    if (typeof raw !== 'string' || !/^[1-9]\d{0,5}$/.test(raw) || Number(raw) > maximum)
      return invalid();
    return Number(raw);
  };
  const search = value.search ?? '';
  if (typeof search !== 'string' || !isCashText(search) || [...search].length > 150)
    return invalid();
  return {
    search: search.trim(),
    page: pageNumber(value.page, 1, 10000),
    limit: pageNumber(value.limit, 20, 100),
  };
}
