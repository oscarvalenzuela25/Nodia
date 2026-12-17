import { roundSalePrice } from "../../../../../../../../utils/salePrice";
import i18n from "../../../../../../../../translate";
import { cashCatalogIdSchema, cashVersionSchema } from "../../../../../../infrastructure/cashSchemas";
import type { OcrProductOptions } from "../../../../../../infrastructure/cashTypes";
import { isMeasurementUnit } from "../../../../../../infrastructure/measurementUnits";
import { normalizeProductAlias, productAliasFits } from "../../../../../../infrastructure/productAliases";
import { previewPriceUpdate, priceUpdateFields, productPrice } from "../../../../../../infrastructure/priceUpdate";
import { barcodeValue } from "../../../../../../infrastructure/salesPolicies";
import { PRODUCT_PRICE_MAX, suggestedProductPrice } from "../ProductModal/productPricing";
import { observeInvoiceStock, reviewLatestInvoiceStock, type InvoiceStockReview } from "./invoiceStock";
import type { PreparedInvoicePriceUpdate } from "./invoicePriceUpdate";
import type {
  ExtractedInvoiceItem,
  OcrPriceDivision,
  ProductEntity,
  ProductLogEntity,
  ProductPriceUpdateField,
  ProductPriceValues,
  VerifyIaProviderItem,
} from "../../../../../../infrastructure/types";

export const normalizeVerifyProviders = (data: unknown): VerifyIaProviderItem[] => {
  if (!Array.isArray(data)) return [];
  return data.filter((item): item is VerifyIaProviderItem =>
    item !== null && typeof item === "object" &&
    typeof item.id === "string" && item.id.length > 0 &&
    typeof item.key === "string" && typeof item.name === "string" &&
    typeof item.is_active === "boolean" && typeof item.can_use_model === "boolean",
  );
};

export interface HistoricalProductData {
  id?: string;
  code: string | null;
  name: string;
  alias?: string | null;
  cost_price: number;
  cost_price_tax: number;
  sale_price: number;
  controlledStock?: number;
  created_at?: string;
}

export interface PriceDiffData {
  diff: number;
  percent: number;
  isIncrease: boolean;
}

export const INVOICE_OFFER_FIELDS = ["offer_price", "is_offer_enabled"] as const;
export const INVOICE_MATCH_FIELDS = ["code", "name", "alias", "barcode", "measurement_unit", "provider_id", "cost_price", "cost_price_tax", "sale_price", ...INVOICE_OFFER_FIELDS, "is_active"] as const;
export const INVOICE_UPDATE_FIELDS = [...INVOICE_MATCH_FIELDS, "is_publish"] as const;
export type InvoiceUpdateField = typeof INVOICE_UPDATE_FIELDS[number];
export interface ManualInvoiceMatch {
  product_id: string;
  business_id: string;
  expected_version: number;
  fields: InvoiceUpdateField[];
}

type InvoicePriceDivision = { divisor: number; base: Partial<ProductPriceValues> };
type InvoicePublication = { productId: string; businessId: string; value: boolean; version: number };

export interface InvoiceProvisionalRow extends OcrProductOptions {
  row_key?: string;
  id?: string;
  code: string;
  invoice_code?: string;
  manual_match?: ManualInvoiceMatch;
  name: string;
  alias?: string | null;
  alias_reviewed?: boolean;
  cost_price: number;
  cost_price_tax: number;
  sale_price: number;
  quantity: number;
  version?: number;
  publication?: InvoicePublication;
  is_publish?: boolean;
  stockReview?: InvoiceStockReview;
  priceUpdate?: PreparedInvoicePriceUpdate | null;
  priceDivision?: InvoicePriceDivision;
  savedPriceDivision?: OcrPriceDivision;
  priceDivisionNeedsReview?: boolean;
  rememberPriceDivision?: boolean;
  ocrPriceDivisionUpdate?: OcrPriceDivision | null;
  priceSourceBeforeMatch?: ProductPriceValues;
  is_active: boolean;
  catalogOptions?: OcrProductOptions & { providerName?: string };
  providerName?: string;
  isUpdate: boolean;
  isLocked?: boolean;
  historicalProduct?: HistoricalProductData;
  priceDiff?: PriceDiffData | null;
  errors: string[];
  isValid: boolean;
}

export const calculatePriceDiff = (
  currentSale: number,
  historicalSale?: number
): PriceDiffData | null => {
  if (
    historicalSale === undefined ||
    historicalSale === null ||
    !Number.isFinite(historicalSale) ||
    !Number.isFinite(currentSale) ||
    historicalSale <= 0 ||
    currentSale <= 0
  ) {
    return null;
  }
  const diff = currentSale - historicalSale;
  if (diff === 0) return null;
  const percent = Math.trunc(((currentSale - historicalSale) / historicalSale) * 100);
  return {
    diff,
    percent: Math.abs(percent),
    isIncrease: diff > 0,
  };
};

export function invoicePriceDivisionSource(row: InvoiceProvisionalRow): ProductPriceValues {
  return {
    cost_price: row.cost_price,
    cost_price_tax: row.cost_price_tax,
    sale_price: row.sale_price,
    ...row.priceDivision?.base,
  };
}

export function invoicePriceDivisionFields(row: InvoiceProvisionalRow): ProductPriceUpdateField[] {
  const source = invoicePriceDivisionSource(row);
  return priceUpdateFields.map(({ key }) => key).filter(key =>
    (!row.manual_match || row.manual_match.fields.includes(key)) && productPrice(source[key]) !== null);
}

export function retainInvoicePriceDivision(row: InvoiceProvisionalRow, keep: (field: ProductPriceUpdateField) => boolean) {
  const division = row.priceDivision;
  if (!division) return undefined;
  const base: Partial<ProductPriceValues> = {};
  for (const { key } of priceUpdateFields) {
    if (division.base[key] !== undefined && keep(key)) base[key] = division.base[key];
  }
  return Object.keys(base).length ? { divisor: division.divisor, base } : undefined;
}

export function applyInvoicePriceDivision(
  row: InvoiceProvisionalRow,
  divisor: number,
  fields: readonly ProductPriceUpdateField[],
): InvoiceProvisionalRow | null {
  if (!Number.isFinite(divisor) || divisor <= 0) return null;
  const prices = invoicePriceDivisionSource(row);
  const base: Partial<ProductPriceValues> = {};
  if (divisor !== 1) {
    const available = invoicePriceDivisionFields(row);
    if (!fields.length || fields.some(field => !available.includes(field))) return null;
    for (const { key, origin, amount } of previewPriceUpdate(prices, divisor, fields)) {
      if (origin === null || amount === null) return null;
      base[key] = origin;
      prices[key] = amount;
    }
  }
  return {
    ...row, ...prices, priceDivision: divisor === 1 ? undefined : { divisor, base },
    priceDiff: calculatePriceDiff(prices.sale_price, row.historicalProduct?.sale_price),
  };
}

export function stageInvoicePriceDivision(
  row: InvoiceProvisionalRow,
  divisor: number,
  fields: readonly ProductPriceUpdateField[],
  remember: boolean,
): InvoiceProvisionalRow | null {
  const adjusted = applyInvoicePriceDivision(row, divisor, fields);
  if (!adjusted) return null;
  return {
    ...adjusted,
    priceDivisionNeedsReview: false,
    rememberPriceDivision: remember,
    ocrPriceDivisionUpdate: remember ? divisor === 1 ? null : { divisor, fields: [...fields] } : undefined,
  };
}

function readSavedPriceDivision(value: ProductEntity["ocr_price_division"]): OcrPriceDivision | undefined {
  return value && Number.isFinite(value.divisor) && value.divisor > 0 && value.divisor !== 1 &&
    Array.isArray(value.fields) && value.fields.length > 0 &&
    new Set(value.fields).size === value.fields.length &&
    value.fields.every(field => priceUpdateFields.some(option => option.key === field))
    ? value : undefined;
}

function applySavedInvoicePriceDivision(row: InvoiceProvisionalRow, savedPriceDivision?: OcrPriceDivision): InvoiceProvisionalRow {
  const current = { ...row, savedPriceDivision, priceDivisionNeedsReview: false };
  if (!savedPriceDivision) return current;
  return applyInvoicePriceDivision(current, savedPriceDivision.divisor, savedPriceDivision.fields)
    ?? { ...current, priceDivisionNeedsReview: true };
}

export function observeInvoicePublication(product?: ProductEntity): InvoicePublication | undefined {
  if (!product || typeof product.is_publish !== "boolean") return undefined;
  const version = cashVersionSchema.safeParse(product.publication_version);
  if (!version.success) return undefined;
  return { productId: product.id, businessId: product.business_id, value: product.is_publish, version: version.data };
}

export function invoicePublicationNeedsReview(row: InvoiceProvisionalRow, product: ProductEntity) {
  const current = observeInvoicePublication(product);
  return row.publication?.productId !== current?.productId || row.publication?.businessId !== current?.businessId ||
    row.publication?.version !== current?.version || row.publication?.value !== current?.value;
}

/** The comparison and the binding must use the same prices for the selected product. */
export function invoiceRowForMatch(row: InvoiceProvisionalRow, product: ProductEntity): InvoiceProvisionalRow {
  const savedPriceDivision = readSavedPriceDivision(product.ocr_price_division);
  if (row.id === product.id || (!row.id && row.rememberPriceDivision !== undefined)) return { ...row, savedPriceDivision };
  return applySavedInvoicePriceDivision({
    ...row,
    ...(row.priceSourceBeforeMatch ?? invoicePriceDivisionSource(row)),
    manual_match: undefined,
    priceDivision: undefined,
    rememberPriceDivision: undefined,
    ocrPriceDivisionUpdate: undefined,
  }, savedPriceDivision);
}

/** New OCR rows use their name; catalog aliases remain independently editable. */
export function invoiceAliasNeedsReview(row: Partial<InvoiceProvisionalRow>): boolean {
  return row.alias_reviewed !== true || typeof row.alias !== "string" || normalizeProductAlias(row.alias) === null || !productAliasFits(row.alias);
}

export function reviewInvoiceAlias(row: InvoiceProvisionalRow, alias: string): InvoiceProvisionalRow {
  const value = normalizeProductAlias(alias);
  if (!value || !productAliasFits(value)) throw new Error(i18n.t("business:product_alias_invalid"));
  const next: InvoiceProvisionalRow = { ...row, alias: value, alias_reviewed: true,
    manual_match: row.manual_match ? { ...row.manual_match, fields: [...new Set([...row.manual_match.fields, "alias" as const])] } : undefined };
  return { ...next, ...validateInvoiceRow(next) };
}

/** A local price edit joins the reviewed fields when the row was manually bound. */
export function reviewInvoiceSalePrice(row: InvoiceProvisionalRow, salePrice: number): InvoiceProvisionalRow {
  const rounded = roundSalePrice(salePrice);
  if (!Number.isInteger(salePrice) || rounded === null) {
    throw new Error(i18n.t("business:invoice_validation_sale"));
  }
  const next: InvoiceProvisionalRow = { ...row, sale_price: rounded,
    priceDiff: calculatePriceDiff(rounded, row.historicalProduct?.sale_price),
    priceDivision: retainInvoicePriceDivision(row, field => field !== "sale_price" || row.sale_price === rounded),
    manual_match: row.manual_match ? { ...row.manual_match, fields: [...new Set([...row.manual_match.fields, "sale_price" as const])] } : undefined };
  return { ...next, ...validateInvoiceRow(next) };
}

/** Keep unselected catalog prices intact; only selected or explicitly edited sale fields round. */
export function invoiceRowEditPrice(row: InvoiceProvisionalRow, edited: Partial<InvoiceProvisionalRow>): Pick<InvoiceProvisionalRow, "sale_price" | "manual_match"> {
  const match = row.manual_match;
  const fields = match ? new Set<InvoiceUpdateField>([...match.fields.filter(field => field !== "is_publish"), ...INVOICE_MATCH_FIELDS.filter(field =>
    edited[field] !== undefined && edited[field] !== row[field])]) : new Set<InvoiceUpdateField>();
  if (match && edited.is_publish !== undefined) fields.add("is_publish");
  if (match && INVOICE_OFFER_FIELDS.some(field => fields.has(field))) {
    INVOICE_OFFER_FIELDS.forEach(field => fields.add(field));
  }
  const writesSale = !match || fields.has("sale_price");
  return {
    sale_price: writesSale ? roundSalePrice(edited.sale_price ?? Number.NaN) ?? Number.NaN : row.sale_price,
    manual_match: match ? { ...match, fields: [...fields] } : undefined,
  };
}

const minMoney = (value: unknown): value is number =>
  typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= PRODUCT_PRICE_MAX;

export function truncateInvoiceMoney(value: unknown): number {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0 || value > PRODUCT_PRICE_MAX) return Number.NaN;
  return Math.trunc(value) || 0;
}

export function parseInvoiceMoneyInput(value: string, language = "es"): number {
  const text = value.trim();
  const grouped = language.startsWith("en") ? /^[1-9]\d{0,2}(,\d{3})+$/ : /^[1-9]\d{0,2}(\.\d{3})+$/;
  if (/^\d+$/.test(text) || grouped.test(text)) return truncateInvoiceMoney(Number(text.replace(/[,.]/g, "")));
  if (/^(\d*|\d{1,3}(\.\d{3})+),\d+$/.test(text)) {
    return truncateInvoiceMoney(Number(text.replace(/\./g, "").replace(",", ".")));
  }
  if (/^(\d*|\d{1,3}(,\d{3})+)\.\d+$/.test(text)) {
    return truncateInvoiceMoney(Number(text.replace(/,/g, "")));
  }
  return Number.NaN;
}

function invoiceBarcodeValid(value: string | null | undefined): boolean {
  if (value == null) return true;
  try { return barcodeValue(value) === value && !/[\p{Cc}\p{Cs}]/u.test(value); } catch { return false; }
}

export function invoiceOptionError(row: OcrProductOptions, field: keyof OcrProductOptions): string | undefined {
  switch (field) {
    case "barcode": return invoiceBarcodeValid(row.barcode) ? undefined : "business:invoice_validation_barcode";
    case "measurement_unit": return row.measurement_unit === undefined || isMeasurementUnit(row.measurement_unit) ? undefined : "product:invalid_measurement_unit";
    case "provider_id": return row.provider_id == null || cashCatalogIdSchema.safeParse(row.provider_id).success ? undefined : "business:invoice_validation_provider";
    default:
      return (row.offer_price != null && !minMoney(row.offer_price)) ||
        (row.is_offer_enabled && row.offer_price == null) ? "business:invoice_validation_offer" : undefined;
  }
}

export function invoiceFieldCanBeSelected(row: InvoiceProvisionalRow, field: InvoiceUpdateField): boolean {
  switch (field) {
    case "alias": return !invoiceAliasNeedsReview(row);
    case "code":
    case "name": return row[field].trim() !== "";
    case "cost_price":
    case "cost_price_tax":
    case "sale_price": return minMoney(row[field]);
    case "is_active": return typeof row.is_active === "boolean";
    case "is_publish": return typeof row.is_publish === "boolean" && row.publication?.productId === row.id;
    case "offer_price":
    case "is_offer_enabled": return row.offer_price !== undefined && row.is_offer_enabled !== undefined && !invoiceOptionError(row, field);
    default: return row[field] !== undefined && !invoiceOptionError(row, field);
  }
}

export function catalogInvoiceOptions(product: ProductEntity): InvoiceProvisionalRow["catalogOptions"] {
  return {
    barcode: product.barcode, measurement_unit: product.measurement_unit,
    provider_id: product.provider_id, providerName: product.provider?.name,
    offer_price: product.offer_price, is_offer_enabled: product.is_offer_enabled,
  };
}

export function invoiceStockUnitChanged(
  row: Pick<InvoiceProvisionalRow, "id" | "measurement_unit" | "manual_match" | "catalogOptions">,
): boolean {
  return row.id !== undefined && row.measurement_unit !== undefined &&
    (!row.manual_match || row.manual_match.fields.includes("measurement_unit")) &&
    row.measurement_unit !== (row.catalogOptions?.measurement_unit ?? "unit");
}

export type InvoiceRowIssue = {
  field?: "code" | "name" | "alias" | "cost_price" | "cost_price_tax" | "sale_price" | "quantity" |
    "barcode" | "measurement_unit" | "provider_id" | "offer_price";
  messageKey: string;
};

function invoiceRowIssues(
  row: Partial<InvoiceProvisionalRow>,
  requireAliasReview = true,
): InvoiceRowIssue[] {
  const issues: InvoiceRowIssue[] = [];

  if (!row.id && (!row.code || !row.code.trim())) {
    issues.push({ field: "code", messageKey: "business:invoice_validation_code" });
  }
  if (!row.name || !row.name.trim()) {
    issues.push({ field: "name", messageKey: "business:invoice_validation_name" });
  }
  if (requireAliasReview && invoiceAliasNeedsReview(row)) {
    issues.push({ field: "alias", messageKey: "business:invoice_alias_required" });
  }
  if (!minMoney(row.cost_price)) {
    issues.push({ field: "cost_price", messageKey: "business:invoice_validation_cost" });
  }
  if (!minMoney(row.cost_price_tax)) {
    issues.push({ field: "cost_price_tax", messageKey: "business:invoice_validation_tax" });
  }
  if (!minMoney(row.sale_price) ||
    ((!row.manual_match || row.manual_match.fields.includes("sale_price")) && roundSalePrice(row.sale_price) === null)) {
    issues.push({ field: "sale_price", messageKey: "business:invoice_validation_sale" });
  }
  if (row.quantity === undefined || !Number.isFinite(row.quantity) || row.quantity < 0) {
    issues.push({ field: "quantity", messageKey: "business:invoice_validation_quantity" });
  }
  for (const field of ["barcode", "measurement_unit", "provider_id", "offer_price"] as const) {
    const messageKey = invoiceOptionError(row, field);
    if (messageKey) issues.push({ field, messageKey });
  }
  return issues;
}

export function validateInvoiceRow(
  row: Partial<InvoiceProvisionalRow>,
  requireAliasReview = true,
): { errors: string[]; isValid: boolean } {
  const errors = invoiceRowIssues(row, requireAliasReview).map(({ messageKey }) => i18n.t(messageKey));
  return { errors, isValid: errors.length === 0 };
}

function submittedInvoiceCode(row: InvoiceProvisionalRow): string {
  return !row.manual_match || row.manual_match.fields.includes("code") ? row.code.trim().toLowerCase() : "";
}

const duplicateCodeIssue = { field: "code", messageKey: "business:invoice_validation_duplicate_code" } as const;
const duplicateTargetIssue = { messageKey: "business:invoice_match_duplicate_target" } as const;

export function firstInvoiceRowIssue(
  row: InvoiceProvisionalRow,
  siblings?: readonly InvoiceProvisionalRow[],
): InvoiceRowIssue | undefined {
  const issue = invoiceRowIssues(row)[0];
  if (issue || !siblings) return issue;
  const code = submittedInvoiceCode(row);
  if (code && siblings.some(candidate => candidate !== row && submittedInvoiceCode(candidate) === code)) return duplicateCodeIssue;
  if (row.id && siblings.some(candidate => candidate !== row && candidate.id === row.id)) return duplicateTargetIssue;
}

export const validateInvoiceRows = (rows: InvoiceProvisionalRow[]): InvoiceProvisionalRow[] => {
  const counts = new Map<string, number>();
  const targets = new Map<string, number>();
  rows.forEach((row) => {
    const code = submittedInvoiceCode(row);
    if (code) counts.set(code, (counts.get(code) ?? 0) + 1);
    if (row.id) targets.set(row.id, (targets.get(row.id) ?? 0) + 1);
  });
  return rows.map((row) => {
    const { errors } = validateInvoiceRow(row);
    if ((counts.get(submittedInvoiceCode(row)) ?? 0) > 1) {
      errors.push(i18n.t(duplicateCodeIssue.messageKey));
    }
    if (row.id && (targets.get(row.id) ?? 0) > 1) errors.push(i18n.t(duplicateTargetIssue.messageKey));
    return { ...row, errors, isValid: errors.length === 0 };
  });
};

export const mapExtractedItemsToRows = (
  items: ExtractedInvoiceItem[],
  existingProducts: ProductEntity[],
  historicalLogs?: ProductLogEntity[],
  providerTax = 19
): InvoiceProvisionalRow[] => {
  const existingMap = new Map<string, ProductEntity>();
  existingProducts.forEach((p) => {
    if (p.code) {
      existingMap.set(p.code.trim().toLowerCase(), p);
    }
  });

  const logsMap = new Map<string, ProductLogEntity>();
  if (historicalLogs && historicalLogs.length > 0) {
    // Collect the latest log per product code or product id
    historicalLogs.forEach((log) => {
      const codeKey = (log.code || "").trim().toLowerCase();
      if (codeKey && !logsMap.has(codeKey)) {
        logsMap.set(codeKey, log);
      }
      if (log.product_id && !logsMap.has(`pid_${log.product_id}`)) {
        logsMap.set(`pid_${log.product_id}`, log);
      }
    });
  }

  const rows: InvoiceProvisionalRow[] = items.map((item) => {
    const code = (item.code || "").trim();
    const existing = code ? existingMap.get(code.toLowerCase()) : undefined;

    // Resolve historical record (from product_logs or existing product catalog snapshot)
    let historicalProduct: HistoricalProductData | undefined;
    const logMatch = code
      ? logsMap.get(code.toLowerCase()) || (existing?.id ? logsMap.get(`pid_${existing.id}`) : undefined)
      : undefined;

    if (logMatch) {
      historicalProduct = {
        id: logMatch.id,
        code: logMatch.code,
        name: logMatch.name,
        alias: logMatch.alias ?? null,
        cost_price: Number(logMatch.cost_price ?? 0),
        cost_price_tax: Number(logMatch.cost_price_tax ?? 0),
        sale_price: Number(logMatch.sale_price ?? 0),
        controlledStock: logMatch.track_stock === true ? logMatch.stock : undefined,
        created_at: logMatch.created_at,
      };
    } else if (existing) {
      historicalProduct = {
        id: existing.id,
        code: existing.code,
        name: existing.name,
        alias: existing.alias ?? null,
        cost_price: Number(existing.cost_price ?? 0),
        cost_price_tax: Number(existing.cost_price_tax ?? 0),
        sale_price: Number(existing.sale_price ?? 0),
        controlledStock: existing.track_stock === true ? existing.stock : undefined,
        created_at: existing.created_at,
      };
    }

    const missingNet = item.cost_price === null || item.cost_price === undefined;
    const missingGross = item.cost_price_tax === null || item.cost_price_tax === undefined;
    let cost_price = truncateInvoiceMoney(item.cost_price);
    let cost_price_tax = truncateInvoiceMoney(item.cost_price_tax);
    const taxFactor = 1 + providerTax / 100;
    if (missingNet && missingGross && item.unit_price !== null && item.unit_price !== undefined) {
      cost_price = truncateInvoiceMoney(item.unit_price);
      cost_price_tax = Math.round(cost_price * taxFactor);
    } else if (missingNet && Number.isFinite(cost_price_tax)) {
      cost_price = Math.round(cost_price_tax / taxFactor);
    } else if (missingGross && Number.isFinite(cost_price)) {
      cost_price_tax = Math.round(cost_price * taxFactor);
    }
    // Initial OCR proposal only. Later edits remain independent of costs.
    const sale_price = suggestedProductPrice(cost_price_tax, 30) ?? Number.NaN;
    const name = (item.name || "").trim();
    const alias = normalizeProductAlias(existing ? existing.alias : name);
    const quantity = typeof item.quantity === "number" ? item.quantity : Number.NaN;

    const priceDiff = calculatePriceDiff(sale_price, historicalProduct?.sale_price);

    const rowData: Partial<InvoiceProvisionalRow> = {
      id: existing?.id,
      code,
      invoice_code: code,
      name,
      alias,
      alias_reviewed: alias !== null && productAliasFits(alias),
      cost_price,
      cost_price_tax,
      sale_price,
      quantity,
      stockReview: observeInvoiceStock(existing),
      version: existing?.version,
      is_active: existing?.is_active ?? true,
      isUpdate: Boolean(existing?.id),
      isLocked: false,
      historicalProduct,
      priceDiff,
    };

    const { errors, isValid } = validateInvoiceRow(rowData);

    return applySavedInvoicePriceDivision({
      id: rowData.id,
      code: rowData.code ?? "",
      invoice_code: code,
      name: rowData.name ?? "",
      alias: rowData.alias ?? null,
      alias_reviewed: rowData.alias_reviewed,
      cost_price: rowData.cost_price ?? 0,
      cost_price_tax: rowData.cost_price_tax ?? 0,
      sale_price: rowData.sale_price ?? 0,
      quantity: rowData.quantity ?? Number.NaN,
      stockReview: rowData.stockReview,
      catalogOptions: existing && catalogInvoiceOptions(existing),
      version: rowData.version,
      publication: observeInvoicePublication(existing),
      is_active: rowData.is_active ?? true,
      isUpdate: Boolean(rowData.isUpdate),
      isLocked: false,
      historicalProduct,
      priceDiff,
      errors,
      isValid,
    }, readSavedPriceDivision(existing?.ocr_price_division));
  });

  // Strict sorting: Red/invalid rows ALWAYS at the top!
  return validateInvoiceRows(rows).sort((a, b) => (a.isValid === b.isValid ? 0 : a.isValid ? 1 : -1));
};

/** Bind by immutable product identity; only checked catalog fields join the later save. */
export function canBindInvoiceProduct(product: ProductEntity, businessId: string): boolean {
  const money = (value: unknown) => (typeof value === 'number' || typeof value === 'string' && value.trim() !== '') && Number.isInteger(Number(value)) && Number(value) >= 0 && Number(value) <= PRODUCT_PRICE_MAX;
  return product.business_id === businessId && cashCatalogIdSchema.safeParse(product.id).success &&
    cashVersionSchema.safeParse(product.version).success &&
    typeof product.name === 'string' && !!product.name.trim() && (product.code === null || typeof product.code === 'string') &&
    typeof product.is_active === 'boolean' && [product.cost_price, product.cost_price_tax, product.sale_price].every(money);
}

export function updateInvoiceProductRevision(row: InvoiceProvisionalRow, product: ProductEntity, businessId: string): InvoiceProvisionalRow {
  if (!canBindInvoiceProduct(product, businessId) || row.id !== product.id) {
    throw new Error(i18n.t("business:invoice_match_invalid_product"));
  }
  if (row.manual_match) return bindInvoiceRow(row, product, row.manual_match.fields, businessId);
  const stockReview = reviewLatestInvoiceStock(observeInvoiceStock(product), row.stockReview);
  return {
    ...row,
    version: product.version,
    publication: observeInvoicePublication(product),
    is_publish: invoicePublicationNeedsReview(row, product) ? undefined : row.is_publish,
    savedPriceDivision: readSavedPriceDivision(product.ocr_price_division),
    stockReview,
    catalogOptions: catalogInvoiceOptions(product),
    historicalProduct: {
      id: product.id,
      code: product.code,
      name: product.name,
      alias: product.alias,
      cost_price: Number(product.cost_price),
      cost_price_tax: Number(product.cost_price_tax),
      sale_price: Number(product.sale_price),
      controlledStock: product.track_stock === true ? product.stock : undefined,
      created_at: product.updated_at,
    },
    priceDiff: calculatePriceDiff(row.sale_price, Number(product.sale_price)),
  };
}

export function bindInvoiceRow(row: InvoiceProvisionalRow, product: ProductEntity, fields: readonly InvoiceUpdateField[], businessId: string): InvoiceProvisionalRow {
  if (!canBindInvoiceProduct(product, businessId)) throw new Error(i18n.t('business:invoice_match_invalid_product'));
  const proposal = invoiceRowForMatch(row, product);
  const catalogFields = [...new Set(fields.filter(field => field !== "is_publish"))];
  if (catalogFields.some(field => !INVOICE_MATCH_FIELDS.includes(field)) ||
    catalogFields.some(field => !invoiceFieldCanBeSelected(proposal, field)) ||
    fields.includes("offer_price") !== fields.includes("is_offer_enabled")) {
    throw new Error(i18n.t('business:invoice_match_invalid_product'));
  }
  const publication = observeInvoicePublication(product);
  const is_publish = row.id === product.id && !invoicePublicationNeedsReview(row, product) ? row.is_publish : undefined;
  const selected: InvoiceUpdateField[] = is_publish === undefined ? catalogFields : [...catalogFields, "is_publish"];
  const stockReview = reviewLatestInvoiceStock(observeInvoiceStock(product), row.id === product.id ? row.stockReview : undefined);
  const next: InvoiceProvisionalRow = {
    ...proposal, id: product.id, code: product.code ?? '', name: product.name,
    alias: typeof product.alias === 'string' && product.alias.trim() ? product.alias.trim() : null,
    alias_reviewed: typeof product.alias === 'string' && !!product.alias.trim() && productAliasFits(product.alias),
    cost_price: Number(product.cost_price), cost_price_tax: Number(product.cost_price_tax), sale_price: Number(product.sale_price),
    version: product.version, stockReview, is_active: product.is_active, isUpdate: true,
    publication, is_publish,
    barcode: undefined, measurement_unit: undefined, provider_id: undefined, providerName: undefined, offer_price: undefined, is_offer_enabled: undefined,
    catalogOptions: catalogInvoiceOptions(product),
    manual_match: { product_id: product.id, business_id: businessId, expected_version: Number(product.version), fields: selected },
    priceDivision: retainInvoicePriceDivision(proposal, field => selected.includes(field)),
    priceDivisionNeedsReview: proposal.priceDivisionNeedsReview && proposal.savedPriceDivision?.fields.some(field => selected.includes(field)),
    priceSourceBeforeMatch: row.id === product.id && row.priceSourceBeforeMatch
      ? row.priceSourceBeforeMatch : invoicePriceDivisionSource(proposal),
    historicalProduct: { id: product.id, code: product.code, name: product.name, alias: product.alias ?? null, cost_price: Number(product.cost_price), cost_price_tax: Number(product.cost_price_tax), sale_price: Number(product.sale_price), controlledStock: product.track_stock === true ? product.stock : undefined, created_at: product.updated_at },
  };
  for (const field of catalogFields) {
    if (field === 'alias') { next.alias = proposal.alias; next.alias_reviewed = proposal.alias_reviewed; }
    else Object.assign(next, { [field]: proposal[field] });
  }
  if (selected.includes("provider_id")) next.providerName = proposal.providerName;
  const fieldValidation = validateInvoiceRow(next, false);
  if (!fieldValidation.isValid) throw new Error(fieldValidation.errors.join(', '));
  return { ...next, ...validateInvoiceRow(next), priceDiff: calculatePriceDiff(next.sale_price, Number(product.sale_price)) };
}

