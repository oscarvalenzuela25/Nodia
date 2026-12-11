import { z } from "zod";

const revision = z.string().regex(/^(0|[1-9]\d{0,18})$/);
const slug = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const mediaPath = /^\/media\/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\/[0-9a-f]{64}$/;
const publishedUrl = /^\/(?:productos|categorias)\/[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const listingSlug = z.string().max(96).regex(slug);
export const categorySlug = z.string().max(120).regex(slug);
export const variantId = z.uuid();
export const searchCursor = z.string().min(1).max(2048).regex(/^[A-Za-z0-9_.-]+$/);
export const searchSort = z.enum(["title", "newest", "relevance"]);

function text(maxLength: number) {
  return z.string().max(maxLength * 2).refine(value => [...value].length <= maxLength);
}

const money = z.strictObject({
  amountMinor: z.string().regex(/^(0|[1-9]\d{0,18})$/),
  currency: z.literal("CLP"),
});

export const storefrontImage = z.strictObject({
  path: z.string().regex(mediaPath),
  altText: text(180),
  width: z.int().positive().max(1024),
  height: z.int().positive().max(1024),
});

const item = z.strictObject({
  id: z.uuid(),
  slug: listingSlug,
  title: text(160),
  summary: text(360).nullable(),
  cover: storefrontImage.nullable(),
  priceFrom: money.nullable(),
  hasPriceRange: z.boolean().optional(),
});

const seo = z.strictObject({
  title: text(70).nullable(),
  description: text(160).nullable(),
});

const category = z.strictObject({
  id: z.uuid(),
  slug: categorySlug,
  title: text(120),
  description: text(360).nullable(),
  seo,
  hasListings: z.boolean(),
});

const variant = z.strictObject({
  variantId,
  values: z.array(z.strictObject({ optionId: z.uuid(), valueId: z.uuid() })).max(3),
  price: money.nullable(),
  availability: z.enum(["in_stock", "out_of_stock", "unavailable", "unknown"]),
});

const option = z.strictObject({
  id: z.uuid(),
  name: text(120),
  values: z.array(z.strictObject({ id: z.uuid(), label: text(120) })).min(1).max(100),
});

export const catalogPageSchema = z.strictObject({
  items: z.array(item).max(24),
  page: z.int().positive(),
  hasNext: z.boolean(),
  catalogRevision: revision,
});

export const searchResultsSchema = z.strictObject({
  items: z.array(item).max(48),
  nextCursor: searchCursor.nullable(),
  catalogRevision: revision,
});

export const categoriesSchema = z.strictObject({
  items: z.array(category),
  catalogRevision: revision,
});

export const categorySchema = category.extend({ catalogRevision: revision });

export const productSchema = z.strictObject({
  id: z.uuid(),
  slug: listingSlug,
  title: text(160),
  summary: text(360).nullable(),
  description: text(12000).nullable(),
  seo,
  images: z.array(storefrontImage).max(10),
  options: z.array(option).max(3),
  variants: z.array(variant).min(1).max(100),
  catalogRevision: revision,
});

export const catalogUrlsSchema = z.strictObject({
  items: z.array(z.strictObject({
    path: z.string().max(132).regex(publishedUrl),
    lastModified: z.iso.datetime({ offset: true }).optional(),
  })).max(50000),
  catalogRevision: revision,
});

export type CatalogImage = z.infer<typeof storefrontImage>;
export type CatalogItem = z.infer<typeof item>;
export type CatalogCategory = z.infer<typeof category>;
export type CatalogPageData = z.infer<typeof catalogPageSchema>;
export type CatalogSearchData = z.infer<typeof searchResultsSchema>;
export type CatalogProduct = z.infer<typeof productSchema>;
export type CatalogVariant = z.infer<typeof variant>;
export type CatalogSort = z.infer<typeof searchSort>;
export type Money = z.infer<typeof money>;
