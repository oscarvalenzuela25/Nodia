import {
  catalogCellEncoding, catalogTransferLimits, decodeCatalogCell, invalidCatalogCsv, readCatalogCsv, serializeCatalogCell,
} from './catalog-csv.js';
import { readShopifyHeader, readShopifyTransferRow } from './shopify-transfer.js';
import {
  type CatalogExportListing, type CatalogExportVariant, type CatalogTransferFormat, type CatalogTransferRecord,
  type TransferGroup, type TransferIssue, type TransferOption, CatalogTransferRow, maxTransferMediaRefs,
  maxTransferOptions, normalizeTransferLabel,
} from './transfer-fields.js';

export { catalogTransferLimits };
export type { CatalogExportListing, CatalogExportVariant, CatalogTransferFormat, TransferGroup, TransferIssue, TransferVariant } from './transfer-fields.js';
export const catalogTransferFormats = ['nodia_catalog_v1', 'shopify_products_v1'] as const;

const requiredNodiaFields = ['listing_key', 'variant_key', 'slug', 'title', 'operation', 'currency'];
const nodiaFields = [...requiredNodiaFields, 'product_id', 'sku_code', 'summary', 'description_markdown',
  'seo_title', 'seo_description', 'options', 'active', 'weight_grams', 'length_mm', 'width_mm', 'height_mm',
  'media_refs', 'listing_version', 'cell_encoding'];
const maxReviewIssues = 200;

export const catalogTransferHeader = nodiaFields.join(',');

export function serializeCatalogTransferRow(group: CatalogExportListing, variant: CatalogExportVariant): string {
  return [
    group.key, variant.key, group.slug, group.title, 'link', group.currency, variant.productId, variant.skuCode,
    group.summary, group.descriptionMarkdown, group.seoTitle, group.seoDescription, JSON.stringify(variant.options),
    variant.active, variant.weightGrams, variant.lengthMm, variant.widthMm, variant.heightMm,
    JSON.stringify(group.mediaRefs), group.listingVersion, catalogCellEncoding,
  ].map(serializeCatalogCell).join(',');
}

function readHeader(cells: readonly string[]): Map<string, number> {
  const header = new Map<string, number>();
  for (const [index, raw] of cells.entries()) {
    const field = raw.trim().toLowerCase();
    if (!field || field.length > 240 || /[\p{Cc}\p{Cs}]/u.test(field) || header.has(field)) invalidCatalogCsv();
    header.set(field, index);
  }
  return header;
}

function readNodiaHeader(fields: Map<string, number>): { fields: Map<string, number>; warnings: TransferIssue[] } {
  if (!requiredNodiaFields.every(field => fields.has(field))
      || !(fields.has('product_id') || fields.has('sku_code'))) invalidCatalogCsv();
  const unexpected = [...fields.keys()].some(field => !nodiaFields.includes(field));
  return { fields, warnings: unexpected ? [{ code: 'NODIA_ADDITIONAL_COLUMNS_IGNORED' }] : [] };
}

function readList(row: CatalogTransferRow, field: string, limit: number, invalid: 'error' | 'warning'): unknown[] {
  const value = row.read(field).trim();
  if (!value) return [];
  try {
    const parsed: unknown = JSON.parse(value);
    if (Array.isArray(parsed) && parsed.length <= limit) return parsed;
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error;
  }
  if (invalid === 'error') row.issue('INVALID_LIST', field);
  else row.warn('INVALID_LIST', field);
  return [];
}

function readNodiaOptions(row: CatalogTransferRow): TransferOption[] {
  return readList(row, 'options', maxTransferOptions, 'error').flatMap(value => {
    if (typeof value !== 'object' || value === null || Array.isArray(value)
        || !('name' in value) || !('value' in value)) {
      row.issue('INVALID_OPTION', 'options');
      return [];
    }
    const option = row.optionPair('options', value.name, value.value);
    return option ? [option] : [];
  });
}

function readNodiaTransferRow(row: CatalogTransferRow): CatalogTransferRecord {
  if (row.read('operation').trim() !== 'link') row.issue('UNSUPPORTED_OPERATION', 'operation');
  const productId = row.id('product_id');
  const skuCode = row.text('sku_code', 255);
  if (!productId && !skuCode) row.issue('SKU_REQUIRED', 'sku_code');
  const active = row.read('active').trim();
  if (active && active !== 'true' && active !== 'false') row.issue('INVALID_FIELD', 'active');
  const lengthMm = row.positiveInt('length_mm');
  const widthMm = row.positiveInt('width_mm');
  const heightMm = row.positiveInt('height_mm');
  if ((lengthMm || widthMm || heightMm) && !(lengthMm && widthMm && heightMm)) {
    row.issue('INCOMPLETE_DIMENSIONS', 'dimensions');
  }
  const media = readList(row, 'media_refs', maxTransferMediaRefs, 'warning').flatMap(value => {
    const reference = row.mediaRef('media_refs', value);
    return reference ? [reference] : [];
  });
  return {
    key: row.key('listing_key'),
    metadata: {
      slug: row.slug('slug'),
      title: row.text('title', 160),
      currency: row.text('currency', 3)?.toUpperCase(),
      summary: row.text('summary', 360),
      descriptionMarkdown: row.text('description_markdown', 12000, true),
      seoTitle: row.text('seo_title', 70),
      seoDescription: row.text('seo_description', 160),
      listingVersion: row.id('listing_version'),
    },
    variant: {
      key: row.key('variant_key'),
      line: row.line,
      productId,
      skuCode,
      options: readNodiaOptions(row),
      active: active !== 'false',
      weightGrams: row.positiveInt('weight_grams'),
      lengthMm,
      widthMm,
      heightMm,
    },
    media,
  };
}

function appendReviewIssue(issues: TransferIssue[], issue: TransferIssue): void {
  if (issues.length === maxReviewIssues) issues.push({ code: 'ADDITIONAL_ISSUES_OMITTED' });
  else if (issues.length < maxReviewIssues) issues.push(issue);
}

const metadataFields = ['slug', 'title', 'summary', 'descriptionMarkdown', 'seoTitle', 'seoDescription',
  'currency', 'listingVersion'] as const;

function mergeRow(group: TransferGroup, row: CatalogTransferRow, record: CatalogTransferRecord): void {
  group.lines.push(row.line);
  for (const field of metadataFields) {
    const value = record.metadata[field];
    if (value === undefined) continue;
    if (group[field] && group[field] !== value) row.issue('INCONSISTENT_GROUP_FIELD', field);
    else group[field] = value;
  }
  if (record.variant) {
    if (group.variants.length < catalogTransferLimits.maxGroupVariants) group.variants.push(record.variant);
    else if (!group.issues.some(issue => issue.code === 'TOO_MANY_VARIANTS')) row.issue('TOO_MANY_VARIANTS', 'variants');
  }
  for (const reference of record.media) {
    if (group.mediaRefs.includes(reference)) continue;
    if (group.mediaRefs.length >= maxTransferMediaRefs) {
      if (!group.warnings.some(warning => warning.code === 'TOO_MANY_MEDIA_REFERENCES')) {
        row.warn('TOO_MANY_MEDIA_REFERENCES', 'media_refs');
      }
      break;
    }
    group.mediaRefs.push(reference);
  }
  for (const issue of row.issues) appendReviewIssue(group.issues, issue);
  for (const warning of row.warnings) appendReviewIssue(group.warnings, warning);
}

function checkGroup(group: TransferGroup, format: CatalogTransferFormat, storeCurrency: string): void {
  const issue = (code: string, field: string, line = group.lines[0]) =>
    appendReviewIssue(group.issues, { code, field, line });
  if (format === 'shopify_products_v1') {
    if (group.currency && !group.issues.some(issue => issue.field === 'currency')) group.sourceCurrency = group.currency;
    if (!group.currency) group.currency = storeCurrency;
  }
  for (const field of ['slug', 'title', 'currency'] as const) {
    if (!group[field]) issue('REQUIRED_FIELD', field);
  }
  if (group.currency && group.currency !== storeCurrency) issue('CURRENCY_MISMATCH', 'currency');
  if (!group.variants.length) issue('VARIANT_REQUIRED', 'variants');

  const groupOptions = new Set(group.variants.flatMap(variant =>
    variant.options.map(option => normalizeTransferLabel(option.name))));
  if (groupOptions.size > maxTransferOptions) issue('TOO_MANY_OPTIONS', 'options');

  const keys = new Set<string>();
  const combinations = new Set<string>();
  const products = new Set<string>();
  const skuCodes = new Set<string>();
  for (const variant of group.variants) {
    if (keys.has(variant.key)) issue('DUPLICATE_VARIANT_KEY', 'variant_key', variant.line);
    keys.add(variant.key);

    const options = new Map<string, string>();
    for (const option of variant.options) {
      const name = normalizeTransferLabel(option.name);
      if (options.has(name)) issue('DUPLICATE_OPTION', 'options', variant.line);
      options.set(name, normalizeTransferLabel(option.value));
    }
    if (!variant.active) continue;
    if (options.size !== groupOptions.size) issue('INCOMPLETE_OPTION_COMBINATION', 'options', variant.line);
    const combination = JSON.stringify([...options.entries()].sort(([left], [right]) =>
      left < right ? -1 : Number(left !== right)));
    if (combinations.has(combination)) issue('DUPLICATE_OPTION_COMBINATION', 'options', variant.line);
    combinations.add(combination);
    if (variant.productId && products.has(variant.productId)
        || variant.skuCode && skuCodes.has(variant.skuCode)) issue('DUPLICATE_SKU', 'sku_code', variant.line);
    if (variant.productId) products.add(variant.productId);
    if (variant.skuCode) skuCodes.add(variant.skuCode);
  }
}

export async function parseCatalogTransfer(
  source: AsyncIterable<Uint8Array>, format: CatalogTransferFormat, storeCurrency: string,
): Promise<{ groups: TransferGroup[]; warnings: TransferIssue[] }> {
  const groups = new Map<string, TransferGroup>();
  const shopify = format === 'shopify_products_v1';
  let header: Map<string, number> | undefined;
  let fieldIndexes: Map<string, number> | undefined;
  let warnings: TransferIssue[] = [];

  for await (const record of readCatalogCsv(source)) {
    if (!header || !fieldIndexes) {
      header = readHeader(record.cells);
      const mapping = shopify ? readShopifyHeader(header) : readNodiaHeader(header);
      fieldIndexes = mapping.fields;
      warnings = mapping.warnings;
      continue;
    }
    if (record.cells.length !== header.size) invalidCatalogCsv();
    const indexes = fieldIndexes;
    const raw = (field: string) => record.cells[indexes.get(field) ?? -1] ?? '';
    const encoding = shopify ? '' : raw('cell_encoding');
    if (encoding && encoding !== catalogCellEncoding) invalidCatalogCsv();
    const row = new CatalogTransferRow(record.line, encoding ? field => decodeCatalogCell(raw(field)) : raw);
    const imported = shopify ? readShopifyTransferRow(row, indexes) : readNodiaTransferRow(row);
    let group = groups.get(imported.key);
    if (!group) {
      group = {
        key: imported.key, lines: [], slug: '', title: '', currency: '',
        variants: [], mediaRefs: [], issues: [], warnings: [],
      };
      groups.set(group.key, group);
    }
    mergeRow(group, row, imported);
  }

  if (!header) invalidCatalogCsv();
  const result = [...groups.values()];
  for (const group of result) checkGroup(group, format, storeCurrency);
  return { groups: result, warnings };
}
