import { describe, expect, it } from "vitest";
import {
  decodeInvoiceOcrDraft, encodeInvoiceOcrDraft, type InvoiceOcrDraft,
} from "../../../../../../../../../modules/business/pages/BusinessDetail/components/ProductsTab/components/ProductInvoiceImport/invoiceOcrDraftData";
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
});
