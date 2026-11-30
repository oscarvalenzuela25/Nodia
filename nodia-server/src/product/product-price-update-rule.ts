import { BadRequestException } from '@nestjs/common';
import { validateCatalogId } from '../common/dto/catalog-id.dto.js';
import { roundProductSalePrice } from './product-sale-price.js';

export const PRODUCT_PRICE_UPDATE_FIELDS = [
  'sale_price',
  'cost_price',
  'cost_price_tax',
] as const;

export type ProductPriceUpdateField = (typeof PRODUCT_PRICE_UPDATE_FIELDS)[number];

export type ProductPriceUpdateRule = {
  target_product_id: string;
  fields: ProductPriceUpdateField[];
};

type PriceUpdateScope = 'session' | 'permanent';

export type ProductPriceUpdateIntent = ProductPriceUpdateRule & {
  divisor: number;
  target_expected_version: number;
  rule_scope: PriceUpdateScope;
  divisor_scope: PriceUpdateScope;
};

const maxProductPrice = 2147483647;
const ruleFields = ['target_product_id', 'fields'] as const;

function invalidRule(): BadRequestException {
  return new BadRequestException('product:invalid_price_update_rule');
}

function ruleObject(value: unknown, keys: readonly string[]): Record<string, unknown> {
  if (
    !value ||
    typeof value !== 'object' ||
    ![Object.prototype, null].includes(Object.getPrototypeOf(value)) ||
    Object.keys(value).some((key) => !keys.includes(key))
  )
    throw invalidRule();
  return value as Record<string, unknown>;
}

export function normalizeProductPriceUpdateRule(value: unknown): ProductPriceUpdateRule {
  const { target_product_id, fields } = ruleObject(value, ruleFields);
  if (
    typeof target_product_id !== 'string' ||
    !Array.isArray(fields) ||
    fields.length === 0 ||
    fields.length > PRODUCT_PRICE_UPDATE_FIELDS.length
  )
    throw invalidRule();
  validateCatalogId(target_product_id, 'product:invalid_price_update_rule');
  const normalizedFields = PRODUCT_PRICE_UPDATE_FIELDS.filter((field) => fields.includes(field));
  if (normalizedFields.length !== fields.length) throw invalidRule();
  return { target_product_id, fields: normalizedFields };
}

export function normalizeProductPriceUpdateDivisor(value: unknown): number {
  if (value === undefined) return 1;
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0)
    throw new BadRequestException('product:invalid_price_update_divisor');
  return value;
}

export function normalizeProductPriceUpdateIntent(value: unknown): ProductPriceUpdateIntent {
  const {
    target_product_id, fields, divisor, target_expected_version, rule_scope, divisor_scope,
  } = ruleObject(value, [
    ...ruleFields, 'divisor', 'target_expected_version', 'rule_scope', 'divisor_scope',
  ]);
  if (
    typeof target_expected_version !== 'number' ||
    !Number.isInteger(target_expected_version) ||
    target_expected_version < 1 ||
    target_expected_version > maxProductPrice ||
    (rule_scope !== 'session' && rule_scope !== 'permanent') ||
    (divisor_scope !== 'session' && divisor_scope !== 'permanent')
  )
    throw invalidRule();
  return {
    ...normalizeProductPriceUpdateRule({ target_product_id, fields }),
    divisor: normalizeProductPriceUpdateDivisor(divisor),
    target_expected_version,
    rule_scope,
    divisor_scope,
  };
}

export function divideProductPriceUpdate(
  field: ProductPriceUpdateField,
  sourceValue: number,
  divisor: number,
): number {
  const checkedDivisor = normalizeProductPriceUpdateDivisor(divisor);
  if (!Number.isInteger(sourceValue) || sourceValue < 0 || sourceValue > maxProductPrice)
    throw new BadRequestException('product:invalid_price');
  const quotient = sourceValue / checkedDivisor;
  if (!Number.isFinite(quotient) || quotient > maxProductPrice)
    throw new BadRequestException('product:invalid_price');
  // Truncation preserves the nearest-ten decision without rounding twice.
  return field === 'sale_price'
    ? roundProductSalePrice(Math.floor(quotient))
    : Math.round(quotient);
}
