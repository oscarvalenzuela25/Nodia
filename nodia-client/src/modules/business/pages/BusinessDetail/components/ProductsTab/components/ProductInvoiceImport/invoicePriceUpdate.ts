import { cashCatalogIdSchema, cashVersionSchema } from "../../../../../../infrastructure/cashSchemas";
import type { OcrPriceUpdateRule } from "../../../../../../infrastructure/cashTypes";
import { previewPriceUpdate, priceUpdateRule, submittedPrice } from "../../../../../../infrastructure/priceUpdate";
import type { ProductEntity, ProductPriceUpdateField, ProductPriceValues } from "../../../../../../infrastructure/types";
import type { InvoiceProvisionalRow } from "./helpers";

type ReviewedPriceTarget = Pick<ProductEntity, "name" | "barcode" | ProductPriceUpdateField>;
export type PreparedInvoicePriceUpdate = { rule: OcrPriceUpdateRule; target: ReviewedPriceTarget; reviewedSource: string };

export function invoicePriceValues(row: InvoiceProvisionalRow): ProductPriceValues {
  return {
    cost_price: row.cost_price,
    cost_price_tax: row.cost_price_tax,
    sale_price: !row.manual_match || row.manual_match.fields.includes("sale_price")
      ? submittedPrice(row, "sale_price") ?? Number.NaN : row.sale_price,
  };
}

export function invoicePriceReviewKey(row: InvoiceProvisionalRow, fields: readonly ProductPriceUpdateField[]) {
  const prices = invoicePriceValues(row);
  return JSON.stringify([row.id ?? row.code.trim(), row.version ?? null, fields.map(field => [field, prices[field]])]);
}

export function prepareInvoicePriceUpdate(row: InvoiceProvisionalRow, rule: OcrPriceUpdateRule, target: ProductEntity): PreparedInvoicePriceUpdate {
  const { name, barcode, sale_price, cost_price, cost_price_tax } = target;
  return { rule, target: { name, barcode, sale_price, cost_price, cost_price_tax }, reviewedSource: invoicePriceReviewKey(row, rule.fields) };
}

export function rememberInvoicePriceUpdate(row: InvoiceProvisionalRow, catalog: ReadonlyMap<string, ProductEntity>): InvoiceProvisionalRow {
  if (!row.id || row.priceUpdate !== undefined) return row;
  const source = catalog.get(row.id);
  const rule = priceUpdateRule(source?.price_update_rule);
  const target = rule ? catalog.get(rule.target_product_id) : undefined;
  if (!rule || !target || !source || !row.version || source.version !== row.version ||
    target.business_id !== source.business_id || target.is_active !== true || !target.version) return row;
  const prepared = { ...row, priceUpdate: prepareInvoicePriceUpdate(row, {
    ...rule, target_expected_version: target.version, divisor: source.price_update_divisor ?? 1,
    rule_scope: "session", divisor_scope: "session",
  }, target) };
  return invoicePriceUpdateNeedsReview(prepared) ? row : prepared;
}

export function invoicePriceUpdateNeedsReview(row: InvoiceProvisionalRow): boolean {
  const prepared = row.priceUpdate;
  if (!prepared) return false;
  const { rule } = prepared;
  return !priceUpdateRule(rule) || row.id === rule.target_product_id ||
    !cashCatalogIdSchema.safeParse(rule.target_product_id).success || !cashVersionSchema.safeParse(rule.target_expected_version).success ||
    (rule.rule_scope !== "session" && rule.rule_scope !== "permanent") ||
    (rule.divisor_scope !== "session" && rule.divisor_scope !== "permanent") ||
    !previewPriceUpdate(invoicePriceValues(row), rule.divisor, rule.fields).every(item => item.amount !== null) ||
    prepared.reviewedSource !== invoicePriceReviewKey(row, rule.fields);
}

export function invoicePriceUpdatesOverlap(rows: InvoiceProvisionalRow[]): boolean {
  const sources = new Set(rows.map(row => row.id));
  const targets = new Set<string>();
  return rows.some(({ priceUpdate }) => {
    if (!priceUpdate) return false;
    const id = priceUpdate.rule.target_product_id;
    if (sources.has(id) || targets.has(id)) return true;
    targets.add(id);
    return false;
  });
}
