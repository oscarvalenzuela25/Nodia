import { BadRequestException } from '@nestjs/common';
import { validateCatalogId } from '../common/dto/catalog-id.dto.js';
import { stockQuantityMillis } from '../common/utils/stock-quantity.js';
import { normalizeProductAlias } from './product-alias.js';
import { validateBarcode } from './product-catalog.js';
import {
  normalizeProductCode,
  validateProductMeasurementUnit,
  type ProductMeasurementUnit,
} from './product-measurement-unit.js';
import { roundProductSalePrice } from './product-sale-price.js';
import { normalizeOcrPriceDivision, type OcrPriceDivision } from './product-ocr-price-division.js';
import { isOcrStockMultiplier, multiplyOcrStockQuantity } from './product-ocr-stock-multiplier.js';
import type { ProductStockAction } from './product-stock.js';
import {
  divideProductPriceUpdate,
  normalizeProductPriceUpdateIntent,
  type ProductPriceUpdateIntent,
} from './product-price-update-rule.js';

const maxInteger = 2147483647;
const maxItems = 500;
const catalogFields = [
  'code',
  'name',
  'alias',
  'cost_price',
  'cost_price_tax',
  'sale_price',
  'barcode',
  'measurement_unit',
  'provider_id',
  'offer_price',
  'is_offer_enabled',
  'is_active',
] as const;
const catalogUpdateFields = [...catalogFields, 'is_publish'] as const;

type OcrLine = {
  invoice_code: string | null;
  name: string;
  alias: string;
  alias_reviewed: true;
  cost_price: number;
  quantity: number;
};

type BaseCatalogFields = {
  code: string | null;
  name: string;
  alias: string;
  cost_price: number;
  cost_price_tax: number;
  sale_price: number;
  is_active: boolean;
};

type OptionalCatalogFields = {
  barcode?: string | null;
  measurement_unit?: ProductMeasurementUnit;
  provider_id?: string | null;
  offer_price?: number | null;
  is_offer_enabled?: boolean;
};

type CatalogPublicationChange = { is_publish?: boolean };
type CatalogChanges = Partial<BaseCatalogFields> & OptionalCatalogFields & CatalogPublicationChange;
type OcrProductFields = BaseCatalogFields & OptionalCatalogFields;
type OcrProductTarget = {
  product_id: string;
  expected_version: number;
  expected_publication_version?: number;
};

type OcrStockIntent = {
  track_stock?: boolean;
  allow_zero_stock_sales?: boolean;
  stock_action?: ProductStockAction;
};

export type { OcrPriceDivision } from './product-ocr-price-division.js';

export type OcrProductItem = {
  line: OcrLine;
  line_cost_divisor?: number;
  ocr_price_division?: OcrPriceDivision | null;
  line_stock_multiplier?: number;
  ocr_stock_multiplier?: number | null;
  price_update_rule?: ProductPriceUpdateIntent;
} & OcrStockIntent & (
  | { kind: 'create'; product: OcrProductFields & { code: string } }
  | ({ kind: 'update'; product: OcrProductFields & CatalogPublicationChange } & OcrProductTarget)
  | ({ kind: 'manual_match'; changes: CatalogChanges } & OcrProductTarget)
);

export type OcrSavedProduct = { id: string; version: number };

const invalid = () => new BadRequestException('business:cash_invalid_command');

function fields(
  value: unknown,
  keys: readonly string[],
): Record<string, unknown> {
  if (
    !value ||
    typeof value !== 'object' ||
    Array.isArray(value) ||
    ![Object.prototype, null].includes(Object.getPrototypeOf(value)) ||
    Object.keys(value).some((key) => !keys.includes(key))
  )
    throw invalid();
  return value as Record<string, unknown>;
}

function text(value: unknown): string {
  if (
    typeof value !== 'string' ||
    value.includes('\u0000') ||
    /[\uD800-\uDFFF]/u.test(value)
  )
    throw invalid();
  return value;
}

function name(value: unknown): string {
  const result = text(value).trim();
  if (!result || Array.from(result).length > 255) throw invalid();
  return result;
}

function alias(value: unknown): string {
  const result = normalizeProductAlias(text(value));
  if (!result) throw invalid();
  return result;
}

function code(value: unknown): string | null {
  return value === null ? null : normalizeProductCode(text(value));
}

function integer(value: unknown, minimum = 0): number {
  if (
    typeof value !== 'number' ||
    !Number.isInteger(value) ||
    value < minimum ||
    value > maxInteger
  )
    throw invalid();
  return value === 0 ? 0 : value;
}

function boolean(value: unknown): boolean {
  if (typeof value !== 'boolean') throw invalid();
  return value;
}

function normalizeOptionalCatalogFields(
  fields: Record<string, unknown>,
): OptionalCatalogFields {
  const result: OptionalCatalogFields = {};
  if (Object.hasOwn(fields, 'barcode')) {
    validateBarcode(fields.barcode);
    result.barcode = fields.barcode === null ? null : text(fields.barcode);
  }
  if (Object.hasOwn(fields, 'measurement_unit')) {
    validateProductMeasurementUnit(fields.measurement_unit);
    result.measurement_unit = fields.measurement_unit;
  }
  if (Object.hasOwn(fields, 'provider_id')) {
    if (fields.provider_id === null) {
      result.provider_id = null;
    } else {
      const providerId = text(fields.provider_id);
      validateCatalogId(providerId, 'business:cash_invalid_command');
      result.provider_id = providerId;
    }
  }
  if (Object.hasOwn(fields, 'offer_price'))
    result.offer_price = fields.offer_price === null ? null : integer(fields.offer_price);
  if (Object.hasOwn(fields, 'is_offer_enabled'))
    result.is_offer_enabled = boolean(fields.is_offer_enabled);
  return result;
}

function normalizeLine(value: unknown): OcrLine {
  const row = fields(value, [
    'invoice_code',
    'name',
    'alias',
    'alias_reviewed',
    'cost_price',
    'quantity',
  ]);
  const quantity = row.quantity;
  if (
    row.alias_reviewed !== true ||
    typeof quantity !== 'number' ||
    !Number.isFinite(quantity) ||
    quantity < 0
  )
    throw invalid();
  return {
    invoice_code: code(row.invoice_code),
    name: name(row.name),
    alias: alias(row.alias),
    alias_reviewed: true,
    cost_price: integer(row.cost_price),
    quantity: quantity === 0 ? 0 : quantity,
  };
}

function normalizeProductFields(product: Record<string, unknown>): OcrProductFields {
  return {
    code: code(product.code),
    name: name(product.name),
    alias: alias(product.alias),
    cost_price: integer(product.cost_price),
    cost_price_tax: integer(product.cost_price_tax),
    sale_price: roundProductSalePrice(product.sale_price),
    is_active: boolean(product.is_active),
    ...normalizeOptionalCatalogFields(product),
  };
}

function normalizePublicationChange(catalog: Record<string, unknown>): CatalogPublicationChange {
  return Object.hasOwn(catalog, 'is_publish')
    ? { is_publish: boolean(catalog.is_publish) }
    : {};
}

function normalizePublicationRevision(
  row: Record<string, unknown>,
  catalog: CatalogPublicationChange,
): Pick<OcrProductTarget, 'expected_publication_version'> {
  const hasRevision = Object.hasOwn(row, 'expected_publication_version');
  if (hasRevision !== Object.hasOwn(catalog, 'is_publish')) throw invalid();
  return hasRevision
    ? { expected_publication_version: integer(row.expected_publication_version, 1) }
    : {};
}

function normalizeChanges(value: unknown, hasStockIntent: boolean): CatalogChanges {
  const changes = fields(value, catalogUpdateFields);
  if (!hasStockIntent && !Object.keys(changes).length) throw invalid();
  return {
    ...(Object.hasOwn(changes, 'code') ? { code: code(changes.code) } : {}),
    ...(Object.hasOwn(changes, 'name') ? { name: name(changes.name) } : {}),
    ...(Object.hasOwn(changes, 'alias') ? { alias: alias(changes.alias) } : {}),
    ...(Object.hasOwn(changes, 'cost_price')
      ? { cost_price: integer(changes.cost_price) }
      : {}),
    ...(Object.hasOwn(changes, 'cost_price_tax')
      ? { cost_price_tax: integer(changes.cost_price_tax) }
      : {}),
    ...(Object.hasOwn(changes, 'sale_price')
      ? { sale_price: roundProductSalePrice(changes.sale_price) }
      : {}),
    ...normalizeOptionalCatalogFields(changes),
    ...(Object.hasOwn(changes, 'is_active')
      ? { is_active: boolean(changes.is_active) }
      : {}),
    ...normalizePublicationChange(changes),
  };
}

function normalizeLineCostDivisor(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0)
    throw invalid();
  return value;
}

function assertMatchesLine(
  product: CatalogChanges,
  line: OcrLine,
  divisor?: number,
): void {
  for (const field of ['name', 'alias'] as const)
    if (product[field] !== undefined && product[field] !== line[field])
      throw invalid();

  if (divisor === undefined && product.cost_price === undefined) return;
  let expectedCost = line.cost_price;
  if (divisor !== undefined) {
    try {
      expectedCost = divideProductPriceUpdate('cost_price', line.cost_price, divisor);
    } catch (error) {
      if (error instanceof BadRequestException) throw invalid();
      throw error;
    }
  }
  if (product.cost_price !== expectedCost) throw invalid();
}

const stockIntentFields = ['track_stock', 'allow_zero_stock_sales', 'stock_action'] as const;

function normalizeStockIntent(row: Record<string, unknown>): OcrStockIntent {
  const intent: OcrStockIntent = {};
  if (Object.hasOwn(row, 'track_stock')) {
    if (typeof row.track_stock !== 'boolean') throw invalid();
    intent.track_stock = row.track_stock;
  }
  if (Object.hasOwn(row, 'allow_zero_stock_sales')) {
    if (typeof row.allow_zero_stock_sales !== 'boolean') throw invalid();
    intent.allow_zero_stock_sales = row.allow_zero_stock_sales;
  }
  if (Object.hasOwn(row, 'stock_action')) {
    const { mode, quantity } = fields(row.stock_action, ['mode', 'quantity']);
    if ((mode !== 'add' && mode !== 'replace') || typeof quantity !== 'number')
      throw invalid();
    if (intent.track_stock === false) throw invalid();
    intent.stock_action = { mode, quantity: stockQuantityMillis(quantity) / 1000 };
  }
  return intent;
}

function normalizeStockMultiplierIntent(
  row: Record<string, unknown>,
  line: OcrLine,
  action?: ProductStockAction,
): Pick<OcrProductItem, 'line_stock_multiplier' | 'ocr_stock_multiplier'> {
  const result: Pick<OcrProductItem, 'line_stock_multiplier' | 'ocr_stock_multiplier'> = {};
  if (Object.hasOwn(row, 'ocr_stock_multiplier')) {
    const multiplier = row.ocr_stock_multiplier;
    if (multiplier !== null && !isOcrStockMultiplier(multiplier)) throw invalid();
    result.ocr_stock_multiplier = multiplier;
  }
  if (Object.hasOwn(row, 'line_stock_multiplier')) {
    const multiplier = row.line_stock_multiplier;
    if (!action || !isOcrStockMultiplier(multiplier) ||
      multiplyOcrStockQuantity(line.quantity, multiplier) !== action.quantity)
      throw invalid();
    result.line_stock_multiplier = multiplier;
  }
  return result;
}

const ocrLineFields = [
  'kind',
  'line',
  'line_cost_divisor',
  'ocr_price_division',
  'line_stock_multiplier',
  'ocr_stock_multiplier',
  'price_update_rule',
  ...stockIntentFields,
] as const;

function normalizeItem(value: unknown): OcrProductItem {
  const row = fields(value, [
    ...ocrLineFields,
    'product',
    'product_id',
    'expected_version',
    'expected_publication_version',
    'changes',
  ]);
  const line = normalizeLine(row.line);
  const divisor = Object.hasOwn(row, 'line_cost_divisor')
    ? normalizeLineCostDivisor(row.line_cost_divisor)
    : undefined;
  const lineIntent = divisor === undefined ? {} : { line_cost_divisor: divisor };
  const divisionIntent = Object.hasOwn(row, 'ocr_price_division')
    ? { ocr_price_division: normalizeOcrPriceDivision(row.ocr_price_division, 'business:cash_invalid_command') }
    : {};
  const stockIntent = normalizeStockIntent(row);
  const stockMultiplierIntent = normalizeStockMultiplierIntent(row, line, stockIntent.stock_action);
  const priceIntent = Object.hasOwn(row, 'price_update_rule')
    ? { price_update_rule: normalizeProductPriceUpdateIntent(row.price_update_rule) }
    : {};
  if (row.kind === 'create') {
    fields(row, [...ocrLineFields, 'product']);
    const product = normalizeProductFields(fields(row.product, catalogFields));
    if (product.code === null) throw invalid();
    assertMatchesLine(product, line, divisor);
    return {
      kind: row.kind,
      line,
      product: { ...product, code: product.code },
      ...lineIntent,
      ...divisionIntent,
      ...stockIntent,
      ...stockMultiplierIntent,
      ...priceIntent,
    };
  }
  if (row.kind !== 'update' && row.kind !== 'manual_match') throw invalid();
  const product_id = text(row.product_id);
  validateCatalogId(product_id, 'business:cash_invalid_command');
  const target = {
    product_id,
    expected_version: integer(row.expected_version, 1),
  };
  const common = [...ocrLineFields, 'product_id', 'expected_version', 'expected_publication_version'];
  if (row.kind === 'manual_match') {
    fields(row, [...common, 'changes']);
    const changes = normalizeChanges(
      row.changes,
      divisionIntent.ocr_price_division !== undefined ||
        stockMultiplierIntent.ocr_stock_multiplier !== undefined ||
        priceIntent.price_update_rule !== undefined ||
        stockIntentFields.some((field) => stockIntent[field] !== undefined),
    );
    assertMatchesLine(changes, line, divisor);
    return { kind: row.kind, line, ...target, changes, ...lineIntent, ...divisionIntent, ...stockIntent, ...stockMultiplierIntent, ...priceIntent,
      ...normalizePublicationRevision(row, changes) };
  }
  fields(row, [...common, 'product']);
  const reviewed = fields(row.product, catalogUpdateFields);
  const product = { ...normalizeProductFields(reviewed), ...normalizePublicationChange(reviewed) };
  assertMatchesLine(product, line, divisor);
  return { kind: row.kind, line, ...target, product, ...lineIntent, ...divisionIntent, ...stockIntent, ...stockMultiplierIntent, ...priceIntent,
    ...normalizePublicationRevision(row, product) };
}

export function normalizeOcrProducts(value: unknown): OcrProductItem[] {
  if (!Array.isArray(value) || value.length < 1 || value.length > maxItems)
    throw invalid();
  const targets = new Set<string>();
  const submittedCodes = new Set<string>();
  return Array.from(value, (row: unknown) => {
    const item = normalizeItem(row);
    if (item.kind !== 'create') {
      if (targets.has(item.product_id)) throw invalid();
      targets.add(item.product_id);
    }
    const suppliedCode = (
      item.kind === 'manual_match' ? item.changes : item.product
    ).code;
    if (suppliedCode) {
      const key = suppliedCode.toLowerCase();
      if (submittedCodes.has(key)) throw invalid();
      submittedCodes.add(key);
    }
    return item;
  });
}

export function buildOcrInvoiceData(
  items: readonly OcrProductItem[],
  products: readonly OcrSavedProduct[],
  issueDate?: string | null,
) {
  return {
    ...(issueDate === undefined ? {} : { issue_date: issueDate }),
    items_count: items.length,
    extracted_items: items.map((item, index) => {
      const { invoice_code, ...reviewed } = item.line;
      return {
        code: invoice_code,
        ...reviewed,
        is_update: item.kind !== 'create',
        ...(item.kind === 'create'
          ? {}
          : { matched_product_id: products[index].id }),
        ...(item.kind === 'manual_match'
          ? {
              selected_update_fields: catalogUpdateFields.filter((field) =>
                Object.hasOwn(item.changes, field),
              ),
            }
          : {}),
      };
    }),
  };
}
