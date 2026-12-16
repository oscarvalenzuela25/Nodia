import { z } from "zod";
import type { CashCategoryOption } from "../../../../../../components/CashExpenseCategoryPicker";
import { cashCatalogIdSchema, cashUuidSchema, cashVersionSchema } from "../../../../../../infrastructure/cashSchemas";
import type { CashMutationAttempt, CashOcrDraftReference, CashScope, OcrConfirmationFields } from "../../../../../../infrastructure/cashTypes";
import { INVOICE_UPDATE_FIELDS, type InvoiceProvisionalRow } from "./helpers";
import { MAX_OCR_CONFIRMATION_ROWS } from "./invoiceOcrConfirmation";
import type { InvoiceStockReview } from "./invoiceStock";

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
  remoteDraft?: CashOcrDraftReference & { name: string };
};

export type InvoiceOcrDraft = {
  id: string;
  review: InvoiceDraftReview;
  pending?: CashMutationAttempt;
  rejection?: string;
};

type StoredInvoiceRow = Omit<InvoiceProvisionalRow, "stockReview"> & {
  stockReview?: Omit<InvoiceStockReview, "quantity"> & { quantity?: string | null };
};

const invalidDraft = () => new Error("invalid_invoice_ocr_draft");
const draftNumber = z.custom<number>((value) => typeof value === "number");
const textOrNull = z.string().nullable();
const reviewPrices = z.looseObject({ cost_price: draftNumber, cost_price_tax: draftNumber, sale_price: draftNumber });
const priceFields = z.array(z.enum(["cost_price", "cost_price_tax", "sale_price"]));
const priceDivision = z.looseObject({ divisor: draftNumber, fields: priceFields });
const productOptions = z.looseObject({
  barcode: textOrNull.optional(),
  provider_id: textOrNull.optional(),
  providerName: z.string().optional(),
  offer_price: draftNumber.nullable().optional(),
  is_offer_enabled: z.boolean().optional(),
});

// Validate the restored values used by the review UI before mounting its controls.
const reviewRowShape = reviewPrices.extend(productOptions.shape).extend({
  id: cashCatalogIdSchema.optional(),
  code: z.string(),
  name: z.string(),
  alias: textOrNull.optional(),
  quantity: draftNumber,
  is_active: z.boolean(),
  isUpdate: z.boolean(),
  isValid: z.boolean(),
  errors: z.array(z.string()),
  manual_match: z.looseObject({
    business_id: cashUuidSchema,
    product_id: cashCatalogIdSchema,
    expected_version: cashVersionSchema,
    fields: z.array(z.enum(INVOICE_UPDATE_FIELDS)),
  }).optional(),
  publication: z.looseObject({
    productId: cashCatalogIdSchema, businessId: cashUuidSchema, version: cashVersionSchema, value: z.boolean(),
  }).optional(),
  stockReview: z.looseObject({
    tracking: z.boolean(),
    observedTracking: z.boolean(),
    observedBalance: draftNumber.nullable(),
    allowZeroSales: z.boolean(),
    observedAllowZeroSales: z.boolean(),
    mode: z.enum(["add", "replace"]),
    quantity: z.string().nullable().optional(),
    savedMultiplier: draftNumber.optional(),
    multiplierOverride: z.looseObject({ value: draftNumber, remember: z.boolean() }).optional(),
  }).optional(),
  catalogOptions: productOptions.optional(),
  historicalProduct: reviewPrices.extend({ code: textOrNull, name: z.string(), controlledStock: draftNumber.optional() }).optional(),
  priceDiff: z.looseObject({ diff: draftNumber, percent: draftNumber, isIncrease: z.boolean() }).nullish(),
  priceDivision: z.looseObject({ divisor: draftNumber, base: reviewPrices.partial() }).optional(),
  priceSourceBeforeMatch: reviewPrices.optional(),
  savedPriceDivision: priceDivision.optional(),
  ocrPriceDivisionUpdate: priceDivision.nullable().optional(),
  priceUpdate: z.looseObject({
    rule: z.looseObject({
      target_product_id: cashCatalogIdSchema, target_expected_version: cashVersionSchema, fields: priceFields, divisor: draftNumber,
    }),
    target: reviewPrices.extend({ name: z.string(), barcode: textOrNull.optional() }),
    reviewedSource: z.string(),
  }).nullish(),
});

export const invoiceDraftReviewRow = z.custom<InvoiceProvisionalRow>((row) => reviewRowShape.safeParse(row).success);

// The original command remains the source for retry. In particular, validation
// never regenerates a command from the review or reorders its JSON keys.
const pendingItem = z.looseObject({
  line: z.looseObject({
    invoice_code: textOrNull, name: z.string(), alias: z.string(), alias_reviewed: z.literal(true),
    cost_price: z.number(), quantity: z.number().nonnegative(),
  }),
});
const pendingTarget = { product_id: cashCatalogIdSchema, expected_version: cashVersionSchema };
const pendingFieldsShape = z.looseObject({
  invoice: z.looseObject({ provider_id: cashCatalogIdSchema, total_amount: z.number().nonnegative() }),
  items: z.array(z.discriminatedUnion("kind", [
    pendingItem.extend({ kind: z.literal("create"), product: z.looseObject({ code: textOrNull }) }),
    pendingItem.extend({ ...pendingTarget, kind: z.literal("update"), product: z.looseObject({ code: textOrNull }) }),
    pendingItem.extend({ ...pendingTarget, kind: z.literal("manual_match"), changes: z.looseObject({}) }),
  ])).min(1).max(MAX_OCR_CONFIRMATION_ROWS),
});

const storedDraft = z.strictObject({
  version: z.literal(1),
  id: cashUuidSchema,
  review: z.strictObject({
    provider: z.strictObject({ businessId: cashUuidSchema, id: cashCatalogIdSchema, name: z.string().optional(), tax: z.number().nullable() }),
    rows: z.array(z.custom<StoredInvoiceRow>((row) => reviewRowShape.safeParse(row).success)),
    code: z.string(),
    total: draftNumber,
    issueDate: z.string(),
    category: z.strictObject({ id: cashCatalogIdSchema, name: z.string(), is_active: z.boolean() }).nullable(),
    reviewedPriceRules: textOrNull,
    remoteDraft: z.strictObject({ id: cashUuidSchema, version: cashVersionSchema, name: z.string() }).optional(),
  }),
  pending: z.strictObject({
    requestKey: cashUuidSchema,
    actorId: z.string().min(1),
    fields: z.custom<OcrConfirmationFields>((fields) => pendingFieldsShape.safeParse(fields).success),
    draft: z.strictObject({ id: cashUuidSchema, version: cashVersionSchema }).optional(),
  }).optional(),
  rejection: z.string().optional(),
});

function encodeNumber(_key: string, value: unknown): unknown {
  return typeof value === "number" && !Number.isFinite(value) ? { $invoiceOcrNumber: String(value) } : value;
}

function decodeNumber(_key: string, value: unknown): unknown {
  if (typeof value !== "object" || value === null || !("$invoiceOcrNumber" in value)) return value;
  if (Object.keys(value).length !== 1) throw invalidDraft();
  switch (value.$invoiceOcrNumber) {
    case "NaN": return Number.NaN;
    case "Infinity": return Number.POSITIVE_INFINITY;
    case "-Infinity": return Number.NEGATIVE_INFINITY;
    default: throw invalidDraft();
  }
}

export function encodeInvoiceOcrDraft(draft: InvoiceOcrDraft): string {
  const { id, pending, rejection } = draft;
  const { file, ...review } = draft.review;
  if (pending && (pending.command.operation !== "invoice_ocr_confirm" || pending.command.file !== file ||
    pending.scope.businessId !== review.provider.businessId || pending.scope.local || pending.requestKey !== id)) {
    throw invalidDraft();
  }
  const journal = pending?.command.operation === "invoice_ocr_confirm"
    ? { requestKey: pending.requestKey, actorId: pending.scope.actorId, fields: pending.command.fields, draft: pending.command.draft }
    : undefined;
  return JSON.stringify({ version: 1, id, review, pending: journal, rejection }, encodeNumber);
}

export function decodeInvoiceOcrDraft(data: string, file: File, scope: CashScope): InvoiceOcrDraft {
  const { id, review, pending, rejection } = storedDraft.parse(JSON.parse(data, decodeNumber));
  if (scope.local || !scope.actorId || !(file instanceof File) || review.provider.businessId !== scope.businessId ||
    review.rows.some((row) => (row.manual_match && row.manual_match.business_id !== scope.businessId) ||
      (row.publication && row.publication.businessId !== scope.businessId))) throw invalidDraft();
  if (pending && (pending.actorId !== scope.actorId || pending.requestKey !== id ||
    pending.fields.invoice.provider_id !== review.provider.id || pending.fields.items.length !== review.rows.length)) {
    throw invalidDraft();
  }
  if (pending?.draft && (pending.draft.id !== review.remoteDraft?.id || pending.draft.version !== review.remoteDraft.version)) {
    throw invalidDraft();
  }

  // Older drafts used null for an untouched new product. A pending command already omitted that adjustment.
  const legacyQuantity = pending ? "" : undefined;
  const rows = review.rows.map(({ stockReview, ...row }) => stockReview ? {
    ...row,
    stockReview: {
      ...stockReview,
      quantity: stockReview.quantity === null ? legacyQuantity : stockReview.quantity,
    },
  } : row);

  return {
    id,
    review: { ...review, file, rows },
    ...(pending ? { pending: {
      scope: { ...scope },
      requestKey: pending.requestKey,
      command: { operation: "invoice_ocr_confirm", fields: pending.fields, file, ...(pending.draft && { draft: pending.draft }) },
    } } : {}),
    ...(rejection === undefined ? {} : { rejection }),
  };
}
