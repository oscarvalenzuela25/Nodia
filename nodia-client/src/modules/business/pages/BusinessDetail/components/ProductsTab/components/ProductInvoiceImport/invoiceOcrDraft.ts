import useAuthStore from "../../../../../../../../store/authStore";
import type { CashCategoryOption } from "../../../../../../components/CashExpenseCategoryPicker";
import type { CashMutationAttempt, CashMutationOutcome, CashScope } from "../../../../../../infrastructure/cashTypes";
import type { InvoiceProvisionalRow } from "./helpers";

export type InvoiceDraftProvider = { businessId: string; id: string; name?: string; tax: number | null };

export type InvoiceDraftReview = {
  file: File;
  provider: InvoiceDraftProvider;
  rows: InvoiceProvisionalRow[];
  code: string;
  total: number;
  issueDate: string;
  category: CashCategoryOption | null;
  reviewedPriceRules: string | null;
};

type InvoiceOcrDraft = {
  id: string;
  review: InvoiceDraftReview;
  pending?: CashMutationAttempt;
  rejection?: string;
};

// Keep the reviewed invoice and File in this tab's memory across route changes.
const drafts = new Map<string, InvoiceOcrDraft>();
const unsubscribeAuth = useAuthStore.subscribe((next, previous) => {
  if (next.sessionVersion !== previous.sessionVersion || next.user?.id !== previous.user?.id ||
    next.sessionStatus === "anonymous") drafts.clear();
});
if (import.meta.hot) import.meta.hot.dispose(unsubscribeAuth);

function canAccessDraft(scope: CashScope): boolean {
  const auth = useAuthStore.getState();
  return !scope.local && Boolean(scope.actorId) && auth.user?.id === scope.actorId &&
    auth.sessionVersion === scope.sessionVersion && auth.sessionStatus !== "anonymous";
}

export function readInvoiceOcrDraft(scope: CashScope): InvoiceOcrDraft | undefined {
  return canAccessDraft(scope) ? drafts.get(scope.businessId) : undefined;
}

export function rememberInvoiceOcrDraft(attempt: CashMutationAttempt, review: InvoiceDraftReview): void {
  const { scope, requestKey, command } = attempt;
  if (!canAccessDraft(scope) || command.operation !== "invoice_ocr_confirm" ||
    scope.businessId !== review.provider.businessId || command.file !== review.file) return;
  drafts.set(scope.businessId, { id: requestKey, review, pending: attempt });
}

export function keepInvoiceOcrReview(scope: CashScope, review: InvoiceDraftReview): void {
  if (!canAccessDraft(scope) || scope.businessId !== review.provider.businessId || drafts.has(scope.businessId)) return;
  drafts.set(scope.businessId, { id: crypto.randomUUID(), review });
}

export function updateInvoiceOcrDraft(scope: CashScope, id: string, review: InvoiceDraftReview, rejection: string | null): void {
  const draft = readInvoiceOcrDraft(scope);
  if (draft?.id !== id || draft.pending || scope.businessId !== review.provider.businessId) return;
  drafts.set(scope.businessId, { ...draft, review, rejection: rejection ?? undefined });
}

export function discardInvoiceOcrDraft(scope: CashScope, id: string): void {
  if (readInvoiceOcrDraft(scope)?.id === id) drafts.delete(scope.businessId);
}

export function settleInvoiceOcrDraft(scope: CashScope, outcome: CashMutationOutcome): void {
  if (outcome.status !== "committed" && outcome.status !== "rejected") return;
  if (outcome.operation !== "invoice_ocr_confirm") return;
  const draft = readInvoiceOcrDraft(scope);
  if (draft?.pending?.requestKey !== outcome.request_key) return;
  if (outcome.status === "committed") drafts.delete(scope.businessId);
  else drafts.set(scope.businessId, { ...draft, pending: undefined, rejection: outcome.error.message });
}
