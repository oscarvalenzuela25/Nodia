import { describe, expect, it } from "vitest";
import { applyInvoicePriceDivision, bindInvoiceRow } from "../../../../../../../../../modules/business/pages/BusinessDetail/components/ProductsTab/components/ProductInvoiceImport/helpers";
import { invoiceConfirmationItem, prepareInvoiceConfirmation } from "../../../../../../../../../modules/business/pages/BusinessDetail/components/ProductsTab/components/ProductInvoiceImport/invoiceOcrConfirmation";
import { invoicePriceUpdateNeedsReview, invoicePriceValues, prepareInvoicePriceUpdate, rememberInvoicePriceUpdate } from "../../../../../../../../../modules/business/pages/BusinessDetail/components/ProductsTab/components/ProductInvoiceImport/invoicePriceUpdate";
import { previewPriceUpdate } from "../../../../../../../../../modules/business/infrastructure/priceUpdate";
import { invoiceRow, product } from "./InvoiceProductMatch/fixtures";

const businessId = "business-a";
const target = { ...product("18", businessId, 7), name: "Galleta individual", sale_price: 800 };
const source = { ...product("17", businessId, 3), name: "Caja de galletas", sale_price: 1547, price_update_divisor: 12,
  alias: "Caja", price_update_rule: { target_product_id: target.id, fields: ["sale_price" as const] } };
const catalog = new Map([[source.id, source], [target.id, target]]);

describe("OCR related product prices", () => {
  it("loads the saved rule at the reviewed target revision and lets the operator omit it for this invoice", () => {
    const row = invoiceRow({ id: source.id, version: source.version, code: "INV", sale_price: 12000, isUpdate: true });
    const prepared = rememberInvoicePriceUpdate(row, catalog);
    const confirmed = invoiceConfirmationItem(prepared, businessId);
    expect(confirmed.price_update_rule).toEqual({
      target_product_id: target.id, target_expected_version: 7, fields: ["sale_price"], divisor: 12,
      rule_scope: "session", divisor_scope: "session",
    });
    expect(previewPriceUpdate(invoicePriceValues(prepared), 12, ["sale_price"])[0].amount).toBe(1000);
    expect(invoicePriceUpdateNeedsReview({ ...prepared, sale_price: 13000 })).toBe(true);
    const divided = applyInvoicePriceDivision(prepared, 2, ["sale_price"])!;
    expect(() => invoiceConfirmationItem(divided, businessId)).toThrow("business:price_update.review_again");
    expect(invoicePriceUpdateNeedsReview(applyInvoicePriceDivision(divided, 1, ["sale_price"])!)).toBe(false);
    const skipped = rememberInvoicePriceUpdate({ ...prepared, priceUpdate: null }, catalog);
    expect(invoiceConfirmationItem(skipped, businessId)).not.toHaveProperty("price_update_rule");
    expect(rememberInvoicePriceUpdate(row, new Map([[source.id, source]]))).toBe(row);
    expect(rememberInvoicePriceUpdate(row, new Map(catalog).set(target.id, { ...target, is_active: false }))).toBe(row);
  });

  it("supports a price-only manual match with a separate persisted divisor and the catalog value for omitted source fields", () => {
    const row = bindInvoiceRow(invoiceRow({ sale_price: 12000 }), source, [], businessId);
    const rule = { target_product_id: target.id, target_expected_version: target.version!, fields: ["sale_price" as const],
      divisor: 2, rule_scope: "session" as const, divisor_scope: "permanent" as const };
    const prepared = { ...row, priceUpdate: prepareInvoicePriceUpdate(row, rule, target) };
    expect(previewPriceUpdate(invoicePriceValues(prepared), 2, rule.fields)[0].amount).toBe(770);
    expect(invoiceConfirmationItem(prepared, businessId)).toMatchObject({ kind: "manual_match", changes: {}, price_update_rule: rule });
  });

  it("rejects a destination that is also an invoice source and preserves an untouched payload", () => {
    const row = invoiceRow({ id: source.id, version: source.version, code: "BOX", sale_price: 12000, isUpdate: true });
    const second = invoiceRow({ id: target.id, version: target.version, code: "UNIT", sale_price: 800, isUpdate: true });
    const invoice = { providerId: "19", code: "INVOICE", total: 12000, issueDate: "" };
    expect(() => prepareInvoiceConfirmation([rememberInvoicePriceUpdate(row, catalog), second], businessId, invoice))
      .toThrow("product:price_update_overlap");
    expect(prepareInvoiceConfirmation([row], businessId, invoice).items[0]).not.toHaveProperty("price_update_rule");
  });
});
