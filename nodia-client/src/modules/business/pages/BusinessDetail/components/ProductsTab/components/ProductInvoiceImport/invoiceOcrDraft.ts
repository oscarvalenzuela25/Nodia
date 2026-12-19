import useAuthStore, { browserSessionIdentity } from "../../../../../../../../store/authStore";
import type { CashMutationAttempt, CashMutationOutcome, CashScope } from "../../../../../../infrastructure/cashTypes";
import { decodeInvoiceOcrDraft, encodeInvoiceOcrDraft, type InvoiceDraftReview, type InvoiceOcrDraft } from "./invoiceOcrDraftData";
import {
  clearInvoiceOcrDraftStorage, readStoredInvoiceOcrDraft, removeStoredInvoiceOcrDraft, writeStoredInvoiceOcrDraft,
  type InvoiceDraftStorageScope,
} from "./invoiceOcrDraftStorage";

import { invoiceDraftFingerprint, invoiceDraftFingerprintWithoutRow, toInvoiceDraftSnapshot } from "./invoiceDrafts";

export type { InvoiceDraftProvider, InvoiceDraftReview, InvoiceOcrDraft } from "./invoiceOcrDraftData";

const drafts = new Map<string, InvoiceOcrDraft>();
const writes = new WeakMap<InvoiceOcrDraft, Promise<boolean>>();
const storedBusinesses = new Set<string>();
const unsubscribeAuth = useAuthStore.subscribe((next, previous) => {
  if (next.token === previous.token && next.user?.id === previous.user?.id &&
    next.sessionVersion === previous.sessionVersion && next.sessionStatus === previous.sessionStatus) return;
  const before = browserSessionIdentity(previous);
  const after = browserSessionIdentity(next);
  const replaced = before && (before.ownerId !== after?.ownerId || before.sessionId !== after?.sessionId);
  if (replaced || next.sessionVersion !== previous.sessionVersion || next.user?.id !== previous.user?.id ||
    next.sessionStatus === "anonymous") {
    drafts.clear();
    storedBusinesses.clear();
  }
  if (replaced || (before && next.sessionStatus === "anonymous")) void clearInvoiceOcrDraftStorage().catch(() => undefined);
});
if (import.meta.hot) import.meta.hot.dispose(unsubscribeAuth);

function canAccessDraft(scope: CashScope): boolean {
  const auth = useAuthStore.getState();
  return !scope.local && Boolean(scope.actorId) && auth.user?.id === scope.actorId &&
    auth.sessionVersion === scope.sessionVersion && auth.sessionStatus !== "anonymous";
}

function storageScope(scope: CashScope): InvoiceDraftStorageScope | null {
  if (!canAccessDraft(scope)) return null;
  const identity = browserSessionIdentity(useAuthStore.getState());
  return identity && { actorId: identity.ownerId, sessionId: identity.sessionId, businessId: scope.businessId };
}

export function canLoadInvoiceOcrDraft(scope: CashScope): boolean {
  return storageScope(scope) !== null;
}

export function readInvoiceOcrDraft(scope: CashScope): InvoiceOcrDraft | undefined {
  return canAccessDraft(scope) ? drafts.get(scope.businessId) : undefined;
}

export async function loadInvoiceOcrDraft(scope: CashScope): Promise<InvoiceOcrDraft | undefined> {
  const memory = readInvoiceOcrDraft(scope);
  const origin = storageScope(scope);
  if (memory || !origin) return memory;
  const stored = await readStoredInvoiceOcrDraft(origin);
  const current = storageScope(scope);
  if (!stored || current?.sessionId !== origin.sessionId || current.actorId !== origin.actorId) return;
  const latest = readInvoiceOcrDraft(scope);
  if (latest) return latest;
  storedBusinesses.add(scope.businessId);
  const draft = decodeInvoiceOcrDraft(stored.data, stored.file, scope);
  drafts.set(scope.businessId, draft);
  writes.set(draft, Promise.resolve(true));
  return draft;
}

function persistDraft(scope: CashScope, draft: InvoiceOcrDraft): Promise<boolean> {
  drafts.set(scope.businessId, draft);
  const origin = storageScope(scope);
  const saved = (async () => {
    if (!origin) return false;
    try {
      await writeStoredInvoiceOcrDraft(origin, { data: encodeInvoiceOcrDraft(draft), file: draft.review.file });
      if (storageScope(scope)?.sessionId === origin.sessionId) storedBusinesses.add(scope.businessId);
      return true;
    } catch {
      return false;
    }
  })();
  writes.set(draft, saved);
  return saved;
}

export function rememberInvoiceOcrDraft(
  attempt: CashMutationAttempt, review: InvoiceDraftReview, pendingRowKey?: string,
): Promise<boolean> {
  const { scope, requestKey, command } = attempt;
  if (!canAccessDraft(scope) || scope.businessId !== review.provider.businessId) return Promise.resolve(false);
  const isLegacyConfirmation = command.operation === "invoice_ocr_confirm" && command.file === review.file;
  const isProductSave = command.operation === "ocr_product_save" &&
    typeof pendingRowKey === "string" && review.rows.some(row => row.row_key === pendingRowKey);
  if (!isLegacyConfirmation && !isProductSave) return Promise.resolve(false);
  return persistDraft(scope, { id: requestKey, review, pending: attempt, pendingRowKey });
}

export function saveInvoiceOcrReview(scope: CashScope, review: InvoiceDraftReview, rejection: string | null): Promise<boolean> {
  if (!canAccessDraft(scope) || scope.businessId !== review.provider.businessId) return Promise.resolve(false);
  const draft = drafts.get(scope.businessId);
  const issue = rejection ?? undefined;
  if (draft && (draft.pending || (draft.review === review && draft.rejection === issue))) {
    return writes.get(draft) ?? Promise.resolve(false);
  }
  return persistDraft(scope, { id: draft?.id ?? crypto.randomUUID(), review, rejection: issue });
}

export async function discardInvoiceOcrDraft(scope: CashScope, id: string): Promise<boolean> {
  const draft = readInvoiceOcrDraft(scope);
  if (draft?.id !== id) return false;
  const origin = storageScope(scope);
  if (origin) {
    try {
      await removeStoredInvoiceOcrDraft(origin);
    } catch (error) {
      // A draft that only reached memory can still be discarded when storage is blocked.
      if (storedBusinesses.has(scope.businessId)) throw error;
    }
  }
  if (readInvoiceOcrDraft(scope)?.id !== id) return false;
  drafts.delete(scope.businessId);
  storedBusinesses.delete(scope.businessId);
  return true;
}

export async function settleInvoiceOcrDraft(scope: CashScope, outcome: CashMutationOutcome): Promise<void> {
  if (outcome.status !== "committed" && outcome.status !== "rejected") return;
  if (outcome.operation !== "invoice_ocr_confirm" && outcome.operation !== "ocr_product_save") return;
  const draft = readInvoiceOcrDraft(scope);
  if (draft?.pending?.requestKey !== outcome.request_key) return;
  if (outcome.status === "rejected") {
    await persistDraft(scope, { ...draft, pending: undefined, pendingRowKey: undefined, rejection: outcome.error.message });
    return;
  }
  if (outcome.operation === "ocr_product_save" && draft.pendingRowKey) {
    const rows = draft.review.rows.filter(row => row.row_key !== draft.pendingRowKey);
    const previous = draft.review.remoteDraft;
    const reference = outcome.result.draft;
    const remoteDraft = previous && reference ? {
      id: reference.id, version: reference.version, name: previous.name,
      baseline: invoiceDraftFingerprintWithoutRow(previous.baseline, draft.pendingRowKey),
    } : undefined;
    const review = { ...draft.review, rows, remoteDraft };
    if (rows.length > 0 && (!remoteDraft ||
      invoiceDraftFingerprint(toInvoiceDraftSnapshot(review)) !== remoteDraft.baseline)) {
      await persistDraft(scope, { id: draft.id, review });
      return;
    }
  }
  drafts.delete(scope.businessId);
  const origin = storageScope(scope);
  // The receipt is authoritative even if the browser cannot remove its local copy.
  if (origin) await removeStoredInvoiceOcrDraft(origin).then(() => {
    if (storageScope(scope)?.sessionId === origin.sessionId && !drafts.has(scope.businessId)) {
      storedBusinesses.delete(scope.businessId);
    }
  }).catch(() => undefined);
}
