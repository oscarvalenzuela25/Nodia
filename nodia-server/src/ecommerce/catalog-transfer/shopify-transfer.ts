import { createHash } from 'node:crypto';
import { PRODUCT_BARCODE_PATTERN } from '../../product/product-catalog.js';
import { invalidCatalogCsv } from './catalog-csv.js';
import {
  type CatalogTransferRecord, type CatalogTransferRow, type TransferIssue, type TransferOption,
  type TransferVariant, normalizeTransferLabel,
} from './transfer-fields.js';

const optionPositions = [1, 2, 3];
const aliases: Record<string, readonly string[]> = {
  handle: ['url handle', 'handle'],
  title: ['title'],
  description: ['description', 'body (html)'],
  sku_code: ['sku', 'variant sku'],
  variant_id: ['variant id'],
  price: ['price', 'variant price'],
  cost: ['cost per item', 'variant cost'],
  barcode: ['barcode', 'variant barcode'],
  stock: ['inventory quantity', 'variant inventory qty', 'variant inventory quantity'],
  weight_grams: ['weight value (grams)', 'variant grams', 'weight (grams)'],
  seo_title: ['seo title'],
  seo_description: ['seo description'],
  product_image: ['product image url', 'image src'],
  variant_image: ['variant image url', 'variant image'],
  currency: ['currency', 'currency code'],
};
for (const position of optionPositions) {
  aliases['option' + position + '_name'] = ['option' + position + ' name'];
  aliases['option' + position + '_value'] = ['option' + position + ' value'];
}

export function readShopifyHeader(header: ReadonlyMap<string, number>): {
  fields: Map<string, number>;
  warnings: TransferIssue[];
} {
  const fields = new Map<string, number>();
  for (const [field, names] of Object.entries(aliases)) {
    for (const name of names) {
      const index = header.get(name);
      if (index === undefined) continue;
      if (fields.has(field)) invalidCatalogCsv();
      fields.set(field, index);
    }
  }
  if (!fields.has('handle') || !fields.has('title')) invalidCatalogCsv();

  const warnings: TransferIssue[] = [{ code: 'SHOPIFY_COMMERCIAL_FIELDS_REVIEW' }];
  if (!fields.has('currency')) warnings.push({ code: 'SHOPIFY_CURRENCY_UNSPECIFIED', field: 'currency' });
  const names = [...header.keys()];
  if (names.some(name => /^(?:included|price|compare-at price)\s*\/|(?:market|international)\b/.test(name))) {
    warnings.push({ code: 'SHOPIFY_MARKETS_IGNORED' });
  }
  if (names.some(name => /\blocation\b|(?:available|on hand)\s*(?:\(|:)/.test(name))) {
    warnings.push({ code: 'SHOPIFY_LOCATION_QUANTITIES_IGNORED' });
  }
  if (names.some(name => /\btax(?:able|es)?\b/.test(name))) warnings.push({ code: 'SHOPIFY_TAXES_IGNORED' });
  if (header.has('barcodes')) warnings.push({ code: 'SHOPIFY_MULTIPLE_BARCODES_IGNORED', field: 'barcode' });
  if (names.some(name => /\bcompare-at price\b/.test(name))) {
    warnings.push({ code: 'SHOPIFY_COMPARE_AT_IGNORED', field: 'price' });
  }
  return { fields, warnings };
}

const htmlEntities: Record<string, string> = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ',
};

function htmlText(description: string): string {
  return description
    .replace(/<!--[\s\S]*?(?:-->|$)/g, '')
    .replace(/<(script|style|iframe|template)\b[^<>]*>[\s\S]*?(?:<\/\1\s*>|$)/gi, '')
    .replace(/<\/?(?:p|div|br|li|ul|ol|h[1-6]|section|article|tr)\b[^<>]*>/gi, '\n')
    .replace(/<[^<>]*>/g, '')
    .replace(/&(#x[0-9a-f]{1,6}|#\d{1,7}|amp|lt|gt|quot|apos|nbsp);/gi, (entity, rawKey: string) => {
      const key = rawKey.toLowerCase();
      if (!key.startsWith('#')) return htmlEntities[key];
      const hexadecimal = key.startsWith('#x');
      const point = Number.parseInt(key.slice(hexadecimal ? 2 : 1), hexadecimal ? 16 : 10);
      if (point < 32 || point > 0x10ffff || (point >= 0x7f && point <= 0x9f)
          || (point >= 0xd800 && point <= 0xdfff)) return entity;
      return String.fromCodePoint(point);
    })
    .replace(/\n{3,}/g, '\n\n');
}

function optionsForShopifyVariant(row: CatalogTransferRow): TransferOption[] {
  const result: TransferOption[] = [];
  for (const position of optionPositions) {
    const name = row.read('option' + position + '_name').trim();
    const value = row.read('option' + position + '_value').trim();
    if (!name && !value) continue;
    if (position === 1 && ['title', 'default title'].includes(name.toLowerCase()) && value.toLowerCase() === 'default title') continue;
    const option = row.optionPair('options', name, value);
    if (option) result.push(option);
  }
  return result;
}

function variantKey(groupKey: string, options: readonly TransferOption[], externalId: string | undefined): string {
  if (externalId) return 'id:' + externalId;
  const pairs = options.map(({ name, value }) => [normalizeTransferLabel(name), normalizeTransferLabel(value)]);
  pairs.sort(([left], [right]) => left < right ? -1 : Number(left !== right));
  return 'combination:' + createHash('sha256').update(JSON.stringify([groupKey, pairs])).digest('hex');
}

function cleanAmount(row: CatalogTransferRow, fields: ReadonlyMap<string, number>, field: 'price' | 'cost' | 'stock') {
  if (!fields.has(field)) return undefined;
  const value = row.read(field).trim();
  if (!value) {
    row.warn('EMPTY_COMMERCIAL_FIELD', field);
    return undefined;
  }
  if (value.length > 32 || !/^-?\d+(?:\.\d+)?$/.test(value) || (field !== 'stock' && value.startsWith('-'))) {
    row.warn('INVALID_COMMERCIAL_FIELD', field);
    return undefined;
  }
  return value;
}

function commerceFields(row: CatalogTransferRow, fields: ReadonlyMap<string, number>): TransferVariant['commercial'] {
  const price = cleanAmount(row, fields, 'price');
  const cost = cleanAmount(row, fields, 'cost');
  const stock = cleanAmount(row, fields, 'stock');
  const barcode = row.read('barcode').trim();
  if (barcode && (barcode.length > 255 || !PRODUCT_BARCODE_PATTERN.test(barcode))) {
    row.warn('INVALID_COMMERCIAL_FIELD', 'barcode');
    return { price, cost, stock };
  }
  return { price, cost, stock, barcode: barcode || undefined };
}

function shopifyVariant(
  row: CatalogTransferRow, fields: ReadonlyMap<string, number>, groupKey: string,
): TransferVariant | undefined {
  const variantFields = ['title', 'sku_code', 'variant_id', 'price', 'cost', 'stock', 'barcode',
    ...optionPositions.flatMap(position => ['option' + position + '_name', 'option' + position + '_value'])];
  if (!variantFields.some(field => row.read(field).trim())) return undefined;
  const skuCode = row.text('sku_code', 255);
  if (!skuCode) row.issue('SKU_REQUIRED', 'sku_code');
  const options = optionsForShopifyVariant(row);
  const externalId = row.text('variant_id', 189);
  const rawWeight = row.read('weight_grams').trim();
  return {
    key: variantKey(groupKey, options, externalId),
    line: row.line,
    skuCode,
    options,
    active: true,
    weightGrams: /^0(?:\.0+)?$/.test(rawWeight) ? undefined : row.positiveInt('weight_grams', 'warning'),
    commercial: commerceFields(row, fields),
  };
}

export function readShopifyTransferRow(
  row: CatalogTransferRow, fields: ReadonlyMap<string, number>,
): CatalogTransferRecord {
  const key = row.key('handle');
  const media = [row.read('product_image'), row.read('variant_image')].flatMap(value => {
    if (!value.trim()) return [];
    const reference = row.mediaRef('media_refs', value, true);
    return reference ? [reference] : [];
  });
  if (media.length) row.warn('MEDIA_REFERENCES_ONLY', 'media_refs');
  return {
    key,
    metadata: {
      slug: row.slug('handle'),
      title: row.text('title', 160),
      currency: row.text('currency', 3)?.toUpperCase(),
      seoTitle: row.text('seo_title', 70),
      seoDescription: row.text('seo_description', 160),
      descriptionMarkdown: row.text('description', 12000, true, htmlText(row.read('description'))),
    },
    variant: shopifyVariant(row, fields, key),
    media,
  };
}
