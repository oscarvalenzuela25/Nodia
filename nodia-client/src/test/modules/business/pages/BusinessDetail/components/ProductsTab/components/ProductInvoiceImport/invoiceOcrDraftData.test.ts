import { describe, expect, it } from "vitest";
import {
  decodeInvoiceOcrDraft, encodeInvoiceOcrDraft, type InvoiceOcrDraft,
} from "../../../../../../../../../modules/business/pages/BusinessDetail/components/ProductsTab/components/ProductInvoiceImport/invoiceOcrDraftData";
import {
  invoiceDraftFingerprint, invoiceDraftFingerprintWithoutRow, restoreInvoiceDraftReview, toInvoiceDraftSnapshot,
} from "../../../../../../../../../modules/business/pages/BusinessDetail/components/ProductsTab/components/ProductInvoiceImport/invoiceDrafts";
import {
  evaluateInvoiceStock, invoiceStockQuantity, observeInvoiceStock,
} from "../../../../../../../../../modules/business/pages/BusinessDetail/components/ProductsTab/components/ProductInvoiceImport/invoiceStock";
import type { CashScope, OcrConfirmationFields } from "../../../../../../../../../modules/business/infrastructure/cashTypes";

const scope: CashScope = { businessId: "c57dba66-9717-44b9-a9d1-0daf5378cad5", actorId: "42", sessionVersion: 6 };
const otherBusiness = "c57dba66-9717-44b9-a9d1-0daf5378cad6";
const id = "d57dba66-9717-44b9-a9d1-0daf5378cad5";

function exampleDraft(): InvoiceOcrDraft {
  return {
    id,
    review: {
      file: new File(["synthetic PDF"], "compra.pdf", { type: "application/pdf", lastModified: 1234 }),
      provider: { id: "19", businessId: scope.businessId, tax: null },
      rows: [{
        name: "Café", code: "", barcode: "000048", alias: null, provider_id: null, offer_price: null,
        is_active: true, isUpdate: false, isValid: false, errors: ["Synthetic review error"],
        quantity: Number.NaN, cost_price: 0, cost_price_tax: Number.POSITIVE_INFINITY, sale_price: Number.NEGATIVE_INFINITY,
      }],
      total: 0,
      code: "OC-00",
      issueDate: "",
      category: null,
      reviewedPriceRules: null,
    },
  };
}

const fields: OcrConfirmationFields = {
  items: [{
    stock_action: { quantity: 16, mode: "add" },
    kind: "create",
    line: { invoice_code: "000", quantity: 4, cost_price: 100, name: "Café", alias_reviewed: true, alias: "Café" },
    product: {
      code: "000", name: "Café", cost_price: 100, is_active: true, alias: "Café",
      cost_price_tax: 119, sale_price: 200, barcode: "000048", offer_price: null,
    },
    line_stock_multiplier: 4,
  }],
  invoice: { total_amount: 400, code: null, provider_id: "19", cash_category_id: null },
};

describe("OCR draft serialization", () => {
  it.each(["", "0", undefined])("recovers an adjustment amount of %s without converting it", quantity => {
    const draft = exampleDraft();
    draft.review.rows[0].stockReview = { ...observeInvoiceStock(), quantity };
    const restored = decodeInvoiceOcrDraft(encodeInvoiceOcrDraft(draft), draft.review.file, scope);
    expect(restored.review.rows[0].stockReview?.quantity).toBe(quantity);
  });

  it.each([
    { pending: false, input: "4", stock: 4 },
    { pending: true, input: "", stock: undefined },
  ])("recovers a legacy untouched row with pending=$pending and stock input '$input'", ({ pending, input, stock }) => {
    const draft = exampleDraft();
    draft.review.rows[0].quantity = 4;
    const legacyFields = {
      ...fields,
      items: [{ ...fields.items[0], stock_action: undefined, line_stock_multiplier: undefined }],
    };
    const attempt: InvoiceOcrDraft["pending"] = pending ? {
      scope, requestKey: id,
      command: { operation: "invoice_ocr_confirm", file: draft.review.file, fields: legacyFields },
    } : undefined;
    const stored: { review: { rows: { stockReview?: object }[] } } =
      JSON.parse(encodeInvoiceOcrDraft({ ...draft, pending: attempt }));
    stored.review.rows[0].stockReview = { ...observeInvoiceStock(), quantity: null };

    const restored = decodeInvoiceOcrDraft(JSON.stringify(stored), draft.review.file, scope);
    const row = restored.review.rows[0];
    if (!row.stockReview) throw new Error("Expected restored stock review");
    expect(invoiceStockQuantity(row.stockReview, row.quantity)).toBe(input);
    expect(evaluateInvoiceStock(row.stockReview, row.quantity)).toEqual(stock === undefined ? {} : {
      action: { mode: "add", quantity: stock },
      projectedBalance: stock,
    });
    expect(restored.pending).toEqual(attempt);
  });

  it("restores missing numbers, explicit null, zero and leading zeros with the decrypted File", () => {
    const draft = { ...exampleDraft(), rejection: "business:cash_invalid_command" };
    const file = new File([draft.review.file], draft.review.file.name, {
      type: draft.review.file.type, lastModified: draft.review.file.lastModified,
    });
    const encoded = encodeInvoiceOcrDraft(draft);
    expect(encoded).not.toContain('"file"');
    const restored = decodeInvoiceOcrDraft(encoded, file, scope);
    expect(restored).toEqual({ ...draft, review: { ...draft.review, file } });
    expect(restored.review.file).toBe(file);
    expect(restored.review.rows[0].quantity).toBeNaN();
    expect(restored.review.rows[0]).toMatchObject({
      barcode: "000048", cost_price: 0, cost_price_tax: Infinity, sale_price: -Infinity, provider_id: null,
    });
  });

  it("preserves the exact pending command while binding the new session and File", () => {
    const draft = exampleDraft();
    const pending: NonNullable<InvoiceOcrDraft["pending"]> = {
      scope, requestKey: id, command: { operation: "invoice_ocr_confirm", file: draft.review.file, fields },
    };
    const encoded = encodeInvoiceOcrDraft({ ...draft, pending });
    expect(encoded).not.toContain("sessionVersion");
    expect(encoded).not.toContain('"file"');
    const file = new File([draft.review.file], draft.review.file.name, {
      type: draft.review.file.type, lastModified: draft.review.file.lastModified,
    });
    const newScope = { ...scope, sessionVersion: scope.sessionVersion + 1 };
    const restored = decodeInvoiceOcrDraft(encoded, file, newScope);
    expect(restored.pending).toMatchObject({ requestKey: id, scope: newScope });
    const command = restored.pending?.command;
    if (command?.operation !== "invoice_ocr_confirm") throw new Error("Expected pending OCR command");
    expect(command.file).toBe(file);
    expect(JSON.stringify(command.fields)).toBe(JSON.stringify(fields));
    expect(restored.review.rows[0].quantity).toBeNaN();
    expect(() => decodeInvoiceOcrDraft(encoded, file, { ...newScope, actorId: "71" })).toThrow();
  });

  it("rejects malformed versions and reviews scoped to a different business", () => {
    const draft = exampleDraft();
    const encoded = encodeInvoiceOcrDraft(draft);
    const stored: Record<string, unknown> = JSON.parse(encoded);
    expect(() => decodeInvoiceOcrDraft(JSON.stringify({ ...stored, version: 2 }), draft.review.file, scope)).toThrow();
    expect(() => decodeInvoiceOcrDraft(encoded, draft.review.file, { ...scope, businessId: otherBusiness })).toThrow();
    draft.review.rows[0].manual_match = {
      business_id: otherBusiness, product_id: "9", expected_version: 1, fields: ["barcode"],
    };
    expect(() => decodeInvoiceOcrDraft(encodeInvoiceOcrDraft(draft), draft.review.file, scope)).toThrow();
  });

  it("restores the pending confirmation against the same remote draft version after reload", () => {
    const draft = exampleDraft();
    const remote = { id: otherBusiness, version: 7 };
    draft.review.remoteDraft = { ...remote, name: "Compra de café" };
    draft.pending = {
      scope, requestKey: id,
      command: { operation: "invoice_ocr_confirm", fields, file: draft.review.file, draft: remote },
    };
    const encoded = encodeInvoiceOcrDraft(draft);
    expect(decodeInvoiceOcrDraft(encoded, draft.review.file, scope)).toEqual(draft);
    expect(() => decodeInvoiceOcrDraft(
      encoded.replace('"version":7,"name"', '"version":9,"name"'), draft.review.file, scope,
    )).toThrow();
  });

  it("recovers the exact product save only against its original row and draft revision", () => {
    const draft = exampleDraft();
    const rowKey = "legacy-0";
    draft.review.rows[0].row_key = rowKey;
    draft.review.remoteDraft = { id: otherBusiness, version: 7, name: "Compra de café" };
    draft.pendingRowKey = rowKey;
    draft.pending = {
      scope, requestKey: id,
      command: {
        operation: "ocr_product_save",
        fields: {
          provider_id: "19",
          item: fields.items[0],
          draft: { id: otherBusiness, version: 7, row_key: rowKey },
        },
      },
    };
    const encoded = encodeInvoiceOcrDraft(draft);
    expect(decodeInvoiceOcrDraft(encoded, draft.review.file, scope)).toEqual(draft);
    expect(() => decodeInvoiceOcrDraft(
      encoded.replace('"rowKey":"legacy-0"', '"rowKey":"legacy-1"'), draft.review.file, scope,
    )).toThrow();
    expect(() => decodeInvoiceOcrDraft(
      encoded.replace('"version":7,"row_key"', '"version":8,"row_key"'), draft.review.file, scope,
    )).toThrow();
  });

  it("stores only review data remotely and restores absent amounts without replacing zero", () => {
    const { review } = exampleDraft();
    review.rows[0].stockReview = { ...observeInvoiceStock(), quantity: "0" };
    review.rows[0].priceSourceBeforeMatch = { cost_price: Number.NaN, cost_price_tax: 0, sale_price: 1350 };
    review.rows[0].priceDivision = { divisor: 2, base: { cost_price_tax: 0 } };
    const snapshot = toInvoiceDraftSnapshot(review);
    const draft = {
      id, name: "Compra de café", version: 1, updated_at: "2026-12-16T12:00:00Z",
      file_name: review.file.name, mime_type: review.file.type, product_count: 1, snapshot,
    };
    expect(snapshot.rows[0]).not.toHaveProperty("errors");
    expect(snapshot.rows[0]).not.toHaveProperty("isValid");
    expect(snapshot.rows[0]).toMatchObject({ quantity: null, cost_price: 0, sale_price: null, barcode: "000048" });
    const restored = restoreInvoiceDraftReview(scope.businessId, draft, review.file);
    expect(restored.rows[0]).toMatchObject({ quantity: Number.NaN, cost_price: 0, sale_price: Number.NaN });
    expect(restored.rows[0].stockReview?.quantity).toBe("0");
    expect(restored.rows[0].priceSourceBeforeMatch).toEqual({ cost_price: Number.NaN, cost_price_tax: 0, sale_price: 1350 });
    expect(restored.rows[0].priceDivision?.base).toEqual({ cost_price_tax: 0 });
    expect(restored.remoteDraft).toEqual({ id, version: 1, name: draft.name });
    expect(restored.rows[0].row_key).toBe("legacy-0");
    const migrated = { ...snapshot, rows: [{ ...snapshot.rows[0], row_key: "legacy-0" }] };
    const reordered = JSON.parse(JSON.stringify(migrated, (_key, value) =>
      value && typeof value === "object" && !Array.isArray(value)
        ? Object.fromEntries(Object.entries(value).reverse())
        : value,
    )) as typeof snapshot;
    expect(invoiceDraftFingerprint(reordered)).toBe(invoiceDraftFingerprint(toInvoiceDraftSnapshot(restored)));
  });

  it("subtracts a saved row from the checkpoint without adopting current edits to another row", () => {
    const { review } = exampleDraft();
    const first = { ...review.rows[0], row_key: "legacy-0" };
    const second = { ...review.rows[0], row_key: "legacy-1", alias: "Alias guardado" };
    const snapshot = toInvoiceDraftSnapshot({ ...review, rows: [first, second] });
    const baseline = invoiceDraftFingerprint(snapshot);
    const remaining = invoiceDraftFingerprintWithoutRow(baseline, first.row_key);
    const edited = toInvoiceDraftSnapshot({ ...review, rows: [{ ...second, alias: "Edición pendiente" }] });

    expect(remaining).toBe(invoiceDraftFingerprint({ ...snapshot, rows: [snapshot.rows[1]] }));
    expect(remaining).not.toBe(invoiceDraftFingerprint(edited));
  });
});
