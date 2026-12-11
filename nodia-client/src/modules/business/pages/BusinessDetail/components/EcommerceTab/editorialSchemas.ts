import { z } from "zod";

export const maxMediaItems = 10;
export const maxImageBytes = 8 * 1024 * 1024;
export const maxAltCharacters = 180;

const positiveId = z.string().regex(/^[1-9]\d{0,18}$/);
const errorCode = z.string().regex(/^[A-Z][A-Z0-9_]{1,63}$/);
const instant = z.iso.datetime({ offset: true });
const position = z.number().int().min(1).max(maxMediaItems);
const dimension = z.number().int().positive();
const connectedListing = { businessId: z.uuid(), storeId: z.uuid(), listingId: z.uuid() };

export const mediaMime = z.enum(["image/jpeg", "image/png", "image/webp"]);
export type MediaMime = z.infer<typeof mediaMime>;

export type MediaSource = { kind: "upload"; mimeType: MediaMime; byteSize: number }
  | { kind: "productImage"; imageId: string };

const dimensions = z.object({ width: dimension, height: dimension });
export const mediaUpload = z.object({
  ...connectedListing,
  uploadId: z.uuid(),
  state: z.enum(["pending", "uploaded", "ready", "rejected", "retired"]),
  expiresAt: instant,
  dimensions: dimensions.nullish(),
  errorCode: errorCode.nullish(),
});

export const altText = z.string().trim().min(1, "business:ecommerce.required_field")
  .refine(value => Array.from(value).length <= maxAltCharacters, "business:ecommerce.text_too_long");

const editableMedia = dimensions.extend({ mediaId: z.uuid(), altText });
const mediaItem = editableMedia.extend({ position });
export const mediaForm = z.object({
  items: z.array(editableMedia).max(maxMediaItems).refine(
    items => new Set(items.map(item => item.mediaId)).size === items.length,
    "business:ecommerce.invalid_input",
  ),
});
export const listingMedia = z.object({
  ...connectedListing,
  listingVersion: positiveId,
  items: z.array(mediaItem).max(maxMediaItems),
  uploads: z.array(mediaUpload).max(20),
});

export const productImagesPage = z.object({
  items: z.array(dimensions.extend({
    imageId: z.uuid(),
    productId: positiveId,
    productName: z.string().min(1).max(510),
    isCover: z.boolean(),
  })).max(20),
  nextCursor: z.uuid().nullable(),
});

const publicationRevision = z.object({
  id: z.uuid(),
  listingVersion: positiveId,
  revision: positiveId,
  slug: z.string().max(96).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  createdAt: instant,
});

export const listingPublication = z.object({
  ...connectedListing,
  listingVersion: positiveId,
  storeState: z.enum(["draft", "active", "paused", "retired"]),
  hasCanonicalDomain: z.boolean(),
  current: publicationRevision.nullable(),
  revisions: z.array(publicationRevision).max(20),
  eligibleVariants: z.number().int().nonnegative(),
  issues: z.array(errorCode),
});

export const publicationRequest = z.object({
  ...connectedListing,
  requestKey: z.uuid(),
  id: z.uuid(),
  publicationRequestId: z.uuid(),
  status: z.enum(["preparing", "published", "withdrawn", "failed"]),
  listingVersion: positiveId,
  publicationId: z.uuid().nullable(),
  catalogRevision: positiveId.nullable(),
  errorCode: errorCode.nullable(),
});

export type MediaForm = z.infer<typeof mediaForm>;
export type MediaUpload = z.infer<typeof mediaUpload>;
export type MediaItem = z.infer<typeof mediaItem>;
export type ListingMedia = z.infer<typeof listingMedia>;
export type ListingPublication = z.infer<typeof listingPublication>;
export type PublicationRequest = z.infer<typeof publicationRequest>;
export type PublicationAction = "publish" | "withdraw";
