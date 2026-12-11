import { z } from "zod";

export const maxCatalogFileBytes = 10 * 1024 * 1024;
export const maxCatalogSelection = 250;
export const catalogTransferFormat = z.enum(["nodia_catalog_v1", "shopify_products_v1"]);
export type CatalogTransferFormat = z.infer<typeof catalogTransferFormat>;

const reviewVersion = z.string().regex(/^[1-9][0-9]{0,18}$/);
const sha256 = z.string().regex(/^[a-f0-9]{64}$/);
const timestamp = z.iso.datetime({ offset: true });
const state = z.enum(["validating", "review", "applying", "completed", "blocked_authority", "failed", "expired"]);
export const catalogGroupState = z.enum(["valid", "error", "selected", "committed", "conflict"]);
export type CatalogGroupState = z.infer<typeof catalogGroupState>;

const issueCode = z.string().regex(/^[A-Z][A-Z0-9_]{0,79}$/);
const issue = z.object({
  code: issueCode,
  field: z.string().max(192).nullish(),
  line: z.int().positive().nullish(),
});
export type CatalogTransferIssue = z.infer<typeof issue>;

export const catalogTransferSummary = z.object({
  id: z.uuid(),
  format: catalogTransferFormat,
  sourceAccountKey: z.string().max(96).nullish(),
  sourceSha256: sha256,
  state,
  reviewVersion,
  reviewDigest: sha256.nullable(),
  totals: z.object({
    groups: z.int().nonnegative(),
    validGroups: z.int().nonnegative(),
    invalidGroups: z.int().nonnegative(),
    selectedGroups: z.int().nonnegative(),
    committedGroups: z.int().nonnegative(),
    conflictGroups: z.int().nonnegative(),
  }),
  warnings: z.array(issue),
  failureCode: issueCode.nullable(),
  createdAt: timestamp,
  expiresAt: timestamp,
});
export type CatalogTransferSummary = z.infer<typeof catalogTransferSummary>;
export const catalogTransferHistory = z.object({ items: z.array(catalogTransferSummary).max(50) });
const groupKey = z.string().min(1).max(192);
const catalogTransferGroup = z.object({
  key: groupKey,
  sourceLines: z.array(z.int().positive()),
  state: catalogGroupState,
  slug: z.string(),
  title: z.string(),
  skus: z.array(z.object({
    key: groupKey,
    productId: z.string().regex(/^[1-9][0-9]{0,18}$/).nullish(),
    skuCode: z.string().nullish(),
    name: z.string().nullish(),
    options: z.array(z.object({ name: z.string(), value: z.string() })).optional(),
  })),
  issues: z.array(issue),
  warnings: z.array(issue),
  result: z.object({ listingId: z.uuid(), version: reviewVersion }).nullable(),
});
export type CatalogTransferGroup = z.infer<typeof catalogTransferGroup>;
export const catalogTransferGroupsPage = z.object({
  items: z.array(catalogTransferGroup).max(50),
  nextCursor: z.string().min(1).max(1024).nullable(),
});

export const prepareCatalogImportReply = z.object({
  id: z.uuid(),
  state: z.literal("validating"),
  reviewVersion: z.literal("1"),
});
export type PrepareCatalogImportReply = z.infer<typeof prepareCatalogImportReply>;
export const confirmCatalogImportReply = z.object({
  id: z.uuid(),
  confirmationId: z.uuid(),
  state: z.literal("applying"),
});
export type ConfirmCatalogImportReply = z.infer<typeof confirmCatalogImportReply>;

const field = "business:ecommerce.transfer_error.";
export const catalogTransferUpload = z.object({
  format: catalogTransferFormat,
  sourceAccountKey: z.string().trim().toLowerCase()
    .refine(value => !value || /^[a-z0-9][a-z0-9._-]{0,95}$/.test(value), field + "source_invalid"),
  file: z.file({ error: field + "file_required" })
    .min(1, field + "file_required").max(maxCatalogFileBytes, field + "file_size")
    .refine(file => /\.csv$/i.test(file.name), field + "file_type"),
}).refine(values => values.format !== "shopify_products_v1" || Boolean(values.sourceAccountKey), {
  path: ["sourceAccountKey"], message: field + "source_required",
});
export type CatalogTransferUpload = z.infer<typeof catalogTransferUpload>;

export function canSelectImportGroup(group: CatalogTransferGroup, state: CatalogTransferSummary["state"]) {
  return group.state === "valid" || (state === "blocked_authority" && group.state === "selected");
}
