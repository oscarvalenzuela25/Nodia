import { useQuery } from "@tanstack/react-query";
import { CanceledError } from "axios";
import { z } from "zod";
import { mainInstance } from "../../../../../../../../config/api";
import { apiPath } from "../../../../../../../../config/apiPath";
import useAuthStore, { hasActiveSession } from "../../../../../../../../store/authStore";
import { cashCatalogIdSchema, cashUuidSchema, cashVersionSchema } from "../../../../../../infrastructure/cashSchemas";
import type { CashScope } from "../../../../../../infrastructure/cashTypes";
import { businessOcrDraftListKey } from "../../../../../../infrastructure/queryKeys";
import { calculatePriceDiff, validateInvoiceRows, type InvoiceProvisionalRow } from "./helpers";
import { invoiceDraftReviewRow, invoiceDraftRowKey, type InvoiceDraftReview } from "./invoiceOcrDraftData";

export const INVOICE_DRAFT_PAGE_SIZE = 20;
const maxInvoiceFileBytes = 10 * 1024 * 1024;
const maxSnapshotRows = 5_000;

const metadataSchema = z.object({
  id: cashUuidSchema,
  version: cashVersionSchema,
  name: z.string().min(1).refine((name) => [...name].length <= 100),
  updated_at: z.iso.datetime({ offset: true }),
  provider_name: z.string().nullish(),
  folio: z.string().nullish(),
  product_count: z.number().int().nonnegative(),
  file_name: z.string().min(1),
  mime_type: z.string().min(1),
});

const draftListSchema = z.object({
  items: z.array(metadataSchema).max(INVOICE_DRAFT_PAGE_SIZE),
  total: z.number().int().nonnegative(),
});
export type InvoiceDraftMeta = z.infer<typeof metadataSchema>;

const wirePricesSchema = z.object({
  cost_price: z.number().nullable(),
  cost_price_tax: z.number().nullable(),
  sale_price: z.number().nullable(),
});
const persistedRowSchema = z.looseObject({
  ...wirePricesSchema.shape,
  row_key: invoiceDraftRowKey.optional(),
  quantity: z.number().nullable(),
  priceSourceBeforeMatch: wirePricesSchema.optional(),
  priceDivision: z.object({ divisor: z.number(), base: wirePricesSchema.partial() }).optional(),
});
const snapshotSchema = z.object({
  schema_version: z.literal(1),
  provider: z.object({
    id: cashCatalogIdSchema,
    tax: z.number().nullable(),
    name: z.string().nullish(),
  }),
  invoice_code: z.string(),
  invoice_total_amount: z.number().nullable(),
  invoice_issue_date: z.string(),
  category: z.object({ id: cashCatalogIdSchema, name: z.string(), is_active: z.boolean() }).nullable(),
  reviewed_price_rules: z.string().nullable(),
  rows: z.array(persistedRowSchema).max(maxSnapshotRows),
});
const detailSchema = metadataSchema.extend({ snapshot: snapshotSchema });
export type InvoiceDraftSnapshot = z.infer<typeof snapshotSchema>;
export type InvoiceDraftDetail = z.infer<typeof detailSchema>;

const numberOrNull = (value: number) => Number.isFinite(value) ? value : null;
const draftPriceFields = ["cost_price", "cost_price_tax", "sale_price"] as const;

function writePriceBase(input: Partial<Record<typeof draftPriceFields[number], number>>) {
  return Object.fromEntries(draftPriceFields.flatMap((field) => {
    const value = input[field];
    return value === undefined ? [] : [[field, numberOrNull(value)]];
  }));
}

function readPriceBase(input: Partial<z.infer<typeof wirePricesSchema>>) {
  return Object.fromEntries(draftPriceFields.flatMap((field) => {
    const value = input[field];
    return value === undefined ? [] : [[field, value ?? Number.NaN]];
  }));
}

function snapshotRow(row: InvoiceProvisionalRow): z.infer<typeof persistedRowSchema> {
  const { priceSourceBeforeMatch, priceDivision, ...data } = row;
  const values: Partial<InvoiceProvisionalRow> = data;
  delete values.errors;
  delete values.isValid;
  delete values.priceDiff;
  return {
    ...values,
    cost_price: numberOrNull(row.cost_price),
    cost_price_tax: numberOrNull(row.cost_price_tax),
    sale_price: numberOrNull(row.sale_price),
    quantity: numberOrNull(row.quantity),
    ...(priceSourceBeforeMatch && { priceSourceBeforeMatch: {
      cost_price: numberOrNull(priceSourceBeforeMatch.cost_price),
      cost_price_tax: numberOrNull(priceSourceBeforeMatch.cost_price_tax),
      sale_price: numberOrNull(priceSourceBeforeMatch.sale_price),
    } }),
    ...(priceDivision && { priceDivision: { divisor: priceDivision.divisor, base: writePriceBase(priceDivision.base) } }),
  };
}

export function toInvoiceDraftSnapshot(review: Omit<InvoiceDraftReview, "file">): InvoiceDraftSnapshot {
  const { id, name, tax } = review.provider;
  return {
    schema_version: 1,
    provider: { id, name: name || undefined, tax },
    invoice_code: review.code,
    invoice_total_amount: numberOrNull(review.total),
    invoice_issue_date: review.issueDate,
    category: review.category,
    reviewed_price_rules: review.reviewedPriceRules,
    rows: review.rows.map(snapshotRow),
  };
}

export function invoiceDraftFingerprint(snapshot: InvoiceDraftSnapshot): string {
  // PostgreSQL JSONB can reorder keys. Preserve array order while comparing values.
  return JSON.stringify(snapshot, (_key, value: unknown) => {
    if (!value || typeof value !== "object" || Array.isArray(value)) return value;
    return Object.fromEntries(Object.entries(value).sort(([left], [right]) => left.localeCompare(right)));
  });
}

export function invoiceDraftFingerprintWithoutRow(fingerprint: string | undefined, rowKey: string): string | undefined {
  if (fingerprint === undefined) return;
  try {
    const snapshot = snapshotSchema.parse(JSON.parse(fingerprint));
    return invoiceDraftFingerprint({ ...snapshot, rows: snapshot.rows.filter(row => row.row_key !== rowKey) });
  } catch {
    return undefined;
  }
}

export function restoreInvoiceDraftReview(
  businessId: string,
  draft: InvoiceDraftDetail,
  file: File,
): InvoiceDraftReview {
  const snapshot = draft.snapshot;
  const rows = snapshot.rows.map((row, index) => {
    const restored = invoiceDraftReviewRow.parse({
      ...row,
      row_key: row.row_key ?? `legacy-${index}`,
      cost_price: row.cost_price ?? Number.NaN,
      cost_price_tax: row.cost_price_tax ?? Number.NaN,
      sale_price: row.sale_price ?? Number.NaN,
      quantity: row.quantity ?? Number.NaN,
      ...(row.priceSourceBeforeMatch && { priceSourceBeforeMatch: readPriceBase(row.priceSourceBeforeMatch) }),
      ...(row.priceDivision && { priceDivision: { divisor: row.priceDivision.divisor, base: readPriceBase(row.priceDivision.base) } }),
      errors: [],
      isValid: false,
    });
    if ((restored.manual_match && restored.manual_match.business_id !== businessId) ||
      (restored.publication && restored.publication.businessId !== businessId)) {
      throw new Error("invalid_invoice_ocr_draft");
    }
    return { ...restored, priceDiff: calculatePriceDiff(restored.sale_price, restored.historicalProduct?.sale_price) };
  });
  if (new Set(rows.map(row => row.row_key)).size !== rows.length) {
    throw new Error("invalid_invoice_ocr_draft");
  }
  return {
    file,
    provider: { ...snapshot.provider, businessId, name: snapshot.provider.name ?? undefined },
    code: snapshot.invoice_code,
    total: snapshot.invoice_total_amount ?? Number.NaN,
    issueDate: snapshot.invoice_issue_date,
    category: snapshot.category,
    reviewedPriceRules: snapshot.reviewed_price_rules,
    rows: validateInvoiceRows(rows),
    remoteDraft: { id: draft.id, version: draft.version, name: draft.name },
  };
}

const canUseDrafts = (scope: CashScope, auth = useAuthStore.getState()) =>
  !scope.local && Boolean(scope.actorId) && auth.user?.id === scope.actorId &&
  auth.sessionVersion === scope.sessionVersion && hasActiveSession(auth);

function route(scope: CashScope, id?: string): string {
  if (!canUseDrafts(scope)) throw new CanceledError("Invoice draft scope changed");
  return apiPath(`/businesses/${cashUuidSchema.parse(scope.businessId)}/ocr-drafts${id ? `/${cashUuidSchema.parse(id)}` : ""}`);
}

export const invoiceDraftKeys = { lists: businessOcrDraftListKey };

export function useInvoiceDrafts(scope: CashScope, enabled: boolean, search: string, page: number) {
  const active = useAuthStore((auth) => canUseDrafts(scope, auth));
  const criteria = { search: search.trim(), page: page + 1, limit: INVOICE_DRAFT_PAGE_SIZE };
  return useQuery({
    queryKey: [...invoiceDraftKeys.lists(scope), criteria],
    enabled: active && enabled,
    queryFn: async ({ signal }) => {
      const { data } = await mainInstance.get<unknown>(route(scope), { params: criteria, signal });
      if (!canUseDrafts(scope)) throw new CanceledError("Invoice draft scope changed");
      return draftListSchema.parse(data);
    },
  });
}

type DraftWrite = { requestKey: string; snapshot: InvoiceDraftSnapshot };
type DraftTarget = { id: string; version: number };

export async function createInvoiceDraft(scope: CashScope, input: DraftWrite & { name: string; file: File }) {
  const form = new FormData();
  form.append("file", input.file);
  const command = JSON.stringify({
    request_key: input.requestKey,
    name: input.name.trim(),
    snapshot: input.snapshot,
  }).replaceAll("\uFFFD", "\\uFFFD");
  form.append("command", command);
  const { data } = await mainInstance.post<unknown>(route(scope), form, { headers: { "Content-Type": undefined } });
  return metadataSchema.parse(data);
}

export async function updateInvoiceDraft(scope: CashScope, input: DraftTarget & DraftWrite) {
  const { data } = await mainInstance.patch<unknown>(route(scope, input.id), {
    request_key: input.requestKey, version: input.version, snapshot: input.snapshot,
  });
  return metadataSchema.parse(data);
}

export async function removeInvoiceDraft(scope: CashScope, input: DraftTarget & { requestKey: string }) {
  await mainInstance.delete(route(scope, input.id), {
    params: { request_key: input.requestKey, version: input.version },
  });
}

export async function loadInvoiceDraft(scope: CashScope, id: string, signal?: AbortSignal) {
  const { data: metadata } = await mainInstance.get<unknown>(route(scope, id), { signal });
  const draft = detailSchema.parse(metadata);
  if (draft.id !== id) throw new Error("invalid_invoice_ocr_draft");
  const { data: document } = await mainInstance.get<Blob>(`${route(scope, id)}/file`, {
    params: { version: draft.version },
    responseType: "blob",
    signal,
  });
  if (!canUseDrafts(scope)) throw new CanceledError("Invoice draft scope changed");
  if (!(document instanceof Blob) || document.size < 1 || document.size > maxInvoiceFileBytes) {
    throw new Error("invalid_invoice_ocr_draft");
  }
  const file = new File([document], draft.file_name, { type: draft.mime_type });
  return { draft, file, review: restoreInvoiceDraftReview(scope.businessId, draft, file) };
}
