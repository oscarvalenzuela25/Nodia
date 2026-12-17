import { z } from "zod";
import type { CashCategoryOption } from "../../../../../../components/CashExpenseCategoryPicker";
import { cashCatalogIdSchema, cashUuidSchema, cashVersionSchema } from "../../../../../../infrastructure/cashSchemas";
import type { CashMutationAttempt, CashMutationCommand, CashOcrDraftReference, CashScope, OcrConfirmationFields, OcrConfirmationItem } from "../../../../../../infrastructure/cashTypes";
import { INVOICE_UPDATE_FIELDS, type InvoiceProvisionalRow } from "./helpers";
import { MAX_OCR_CONFIRMATION_ROWS } from "./invoiceOcrConfirmation";
import type { InvoiceStockReview } from "./invoiceStock";

type OcrProductSaveCommand = Extract<CashMutationCommand, { operation: "ocr_product_save" }>;

export const invoiceDraftRowKey = z.union([cashUuidSchema, z.string().regex(/^legacy-(0|[1-9][0-9]{0,3})$/)]);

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
  remoteDraft?: CashOcrDraftReference & { name: string; baseline?: string };
};

export type InvoiceOcrDraft = {
  id: string;
  review: InvoiceDraftReview;
  pending?: CashMutationAttempt;
  pendingRowKey?: string;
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
  row_key: invoiceDraftRowKey.optional(),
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
const pendingConfirmationItem = z.discriminatedUnion("kind", [
  pendingItem.extend({ kind: z.literal("create"), product: z.looseObject({ code: textOrNull }) }),
  pendingItem.extend({ ...pendingTarget, kind: z.literal("update"), product: z.looseObject({ code: textOrNull }) }),
  pendingItem.extend({ ...pendingTarget, kind: z.literal("manual_match"), changes: z.looseObject({}) }),
]);
const pendingFieldsShape = z.looseObject({
  invoice: z.looseObject({ provider_id: cashCatalogIdSchema, total_amount: z.number().nonnegative() }),
  items: z.array(pendingConfirmationItem).min(1).max(MAX_OCR_CONFIRMATION_ROWS),
});
const pendingProductFields = z.strictObject({
  provider_id: cashCatalogIdSchema,
  item: z.custom<OcrConfirmationItem>(item => pendingConfirmationItem.safeParse(item).success),
  draft: z.strictObject({ id: cashUuidSchema, version: cashVersionSchema, row_key: invoiceDraftRowKey }).optional(),
});
const journalIdentity = { requestKey: cashUuidSchema, actorId: z.string().min(1) };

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
    remoteDraft: z.strictObject({ id: cashUuidSchema, version: cashVersionSchema, name: z.string(), baseline: z.string().optional() }).optional(),
  }),
  pending: z.union([
    z.strictObject({
      ...journalIdentity,
      fields: z.custom<OcrConfirmationFields>((fields) => pendingFieldsShape.safeParse(fields).success),
      draft: z.strictObject({ id: cashUuidSchema, version: cashVersionSchema }).optional(),
    }),
    z.strictObject({
      ...journalIdentity,
      operation: z.literal("ocr_product_save"),
      rowKey: invoiceDraftRowKey,
      fields: pendingProductFields,
    }),
  ]).optional(),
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
  const { id, pending, pendingRowKey, rejection } = draft;
  const { file, ...review } = draft.review;
  const command = pending?.command;
  if (pending && (pending.scope.businessId !== review.provider.businessId ||
    pending.scope.local || pending.requestKey !== id)) throw invalidDraft();
  const identity = pending && { requestKey: pending.requestKey, actorId: pending.scope.actorId };
  let journal;
  if (command?.operation === "invoice_ocr_confirm" && command.file === file) {
    journal = { ...identity, fields: command.fields, draft: command.draft };
  } else if (command?.operation === "ocr_product_save" && pendingRowKey) {
    journal = { ...identity, operation: command.operation, rowKey: pendingRowKey, fields: command.fields };
  } else if (command) {
    throw invalidDraft();
  }
  return JSON.stringify({ version: 1, id, review, pending: journal, rejection }, encodeNumber);
}

export function decodeInvoiceOcrDraft(data: string, file: File, scope: CashScope): InvoiceOcrDraft {
  const { id, review, pending, rejection } = storedDraft.parse(JSON.parse(data, decodeNumber));
  if (scope.local || !scope.actorId || !(file instanceof File) || review.provider.businessId !== scope.businessId ||
    review.rows.some((row) => (row.manual_match && row.manual_match.business_id !== scope.businessId) ||
      (row.publication && row.publication.businessId !== scope.businessId))) throw invalidDraft();
  let command: CashMutationCommand | undefined;
  let pendingRowKey: string | undefined;
  if (pending) {
    if (pending.actorId !== scope.actorId || pending.requestKey !== id) throw invalidDraft();
    if ("operation" in pending) {
      const draft = pending.fields.draft;
      if (pending.fields.provider_id !== review.provider.id ||
        review.rows.filter(row => row.row_key === pending.rowKey).length !== 1 ||
        (draft ? (draft.id !== review.remoteDraft?.id || draft.version !== review.remoteDraft.version ||
          draft.row_key !== pending.rowKey) : review.remoteDraft !== undefined)) throw invalidDraft();
      command = { operation: pending.operation, fields: pending.fields } satisfies OcrProductSaveCommand;
      pendingRowKey = pending.rowKey;
    } else {
      if (pending.fields.invoice.provider_id !== review.provider.id || pending.fields.items.length !== review.rows.length ||
        (pending.draft && (pending.draft.id !== review.remoteDraft?.id ||
          pending.draft.version !== review.remoteDraft.version))) throw invalidDraft();
      command = { operation: "invoice_ocr_confirm", fields: pending.fields, file, ...(pending.draft && { draft: pending.draft }) };
    }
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
    ...(pending && command ? { pending: { scope: { ...scope }, requestKey: pending.requestKey, command } } : {}),
    ...(pendingRowKey ? { pendingRowKey } : {}),
    ...(rejection === undefined ? {} : { rejection }),
  };
}
