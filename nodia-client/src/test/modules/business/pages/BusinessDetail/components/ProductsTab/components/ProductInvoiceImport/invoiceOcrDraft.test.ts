import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  discardInvoiceOcrDraft, readInvoiceOcrDraft, rememberInvoiceOcrDraft, saveInvoiceOcrReview, settleInvoiceOcrDraft,
  type InvoiceDraftReview,
} from "../../../../../../../../../modules/business/pages/BusinessDetail/components/ProductsTab/components/ProductInvoiceImport/invoiceOcrDraft";
import type { CashMutationAttempt, CashScope } from "../../../../../../../../../modules/business/infrastructure/cashTypes";
import useAuthStore from "../../../../../../../../../store/authStore";

const businessId = "c57dba66-9717-44b9-a9d1-0daf5378cad5";
const actorId = "42";
const signIn = () => useAuthStore.getState().login({
  token: "synthetic-test-token", user: { id: actorId, name: "Synthetic operator" }, expiresAt: Date.now() + 60_000,
});
const review = (): InvoiceDraftReview => ({
  file: new File(["synthetic"], "invoice.pdf", { type: "application/pdf" }),
  provider: { businessId, id: "9", tax: 19 }, rows: [],
  code: "DRAFT", total: 100, issueDate: "", category: null, reviewedPriceRules: null,
});
const scope = (): CashScope => ({ businessId, actorId, sessionVersion: useAuthStore.getState().sessionVersion });
const submission = (file: File): CashMutationAttempt => ({
  scope: scope(), requestKey: crypto.randomUUID(),
  command: { operation: "invoice_ocr_confirm", file, fields: { invoice: { provider_id: "9", code: "DRAFT", total_amount: 100 }, items: [] } },
});

describe("OCR draft continuity", () => {
  beforeEach(signIn);
  afterEach(() => useAuthStore.getState().logout());

  it("keeps a review in memory if persistence is unavailable and clears it on sign-out", async () => {
    const original = scope();
    const snapshot = review();
    expect(await saveInvoiceOcrReview(original, snapshot, null)).toBe(false);
    expect(readInvoiceOcrDraft(original)?.review.file).toBe(snapshot.file);
    expect(readInvoiceOcrDraft({ ...original, businessId: crypto.randomUUID() })).toBeUndefined();

    useAuthStore.getState().logout();
    signIn();
    expect(readInvoiceOcrDraft(original)).toBeUndefined();
    expect(readInvoiceOcrDraft(scope())).toBeUndefined();
  });

  it("lets the user discard a memory-only draft when browser storage rejects the write and delete", async () => {
    const sessionId = "db0229c2-bc10-4352-a446-ed07ebcfe7e3";
    const claims = btoa(JSON.stringify({ sub: actorId, sid: sessionId, token_use: "access" })).replace(/=+$/, "");
    useAuthStore.getState().login({
      token: `fixture.${claims}.signature`, user: { id: actorId, name: "Synthetic operator" }, expiresAt: Date.now() + 60_000,
    });
    sessionStorage.setItem("nodia.invoice-ocr-drafts.v1", JSON.stringify({
      actorId, sessionId, tabId: crypto.randomUUID(), secret: "a".repeat(64),
    }));
    const original = scope();
    expect(await saveInvoiceOcrReview(original, review(), null)).toBe(false);
    const draft = readInvoiceOcrDraft(original);
    expect(draft).toBeDefined();
    expect(await discardInvoiceOcrDraft(original, draft!.id)).toBe(true);
    expect(readInvoiceOcrDraft(original)).toBeUndefined();
  });

  it("keeps a newer attempt when an earlier receipt or discard arrives late", async () => {
    const snapshot = review();
    const previous = submission(snapshot.file);
    const current = submission(snapshot.file);
    await rememberInvoiceOcrDraft(previous, snapshot);
    await rememberInvoiceOcrDraft(current, snapshot);
    const receipt = {
      status: "committed", operation: "invoice_ocr_confirm",
      result: { invoice_id: "81", invoice_version: 1, cash_movement_id: null, products: [] },
    } as const;
    await settleInvoiceOcrDraft(scope(), { ...receipt, result: { ...receipt.result, products: [] }, request_key: previous.requestKey });
    expect(await discardInvoiceOcrDraft(scope(), previous.requestKey)).toBe(false);
    expect(readInvoiceOcrDraft(scope())?.pending).toBe(current);
    await settleInvoiceOcrDraft(scope(), { ...receipt, result: { ...receipt.result, products: [] }, request_key: current.requestKey });
    expect(readInvoiceOcrDraft(scope())).toBeUndefined();
  });
});
