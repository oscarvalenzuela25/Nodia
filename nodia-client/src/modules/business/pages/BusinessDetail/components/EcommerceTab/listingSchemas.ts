import { z } from "zod";

const required = "business:ecommerce.required_field";
const tooLong = "business:ecommerce.text_too_long";
const invalid = "business:ecommerce.invalid_input";
const within = (limit: number) => (value: string) => Array.from(value).length <= limit;
const positiveId = z.string().regex(/^[1-9][0-9]{0,18}$/);
const reasonCodes = z.array(z.string().regex(/^[A-Z][A-Z0-9_]{1,63}$/));
const dimensions = z.object({
  length: z.number().int().positive(),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
});

export const maxCatalogSearch = 120;
export const listingStatus = z.enum(["draft", "archived"]);
export const skuCandidate = z.object({
  id: positiveId,
  name: z.string().min(1).refine(within(255)),
  code: z.string().refine(within(255)).nullable(),
  measurementUnit: z.enum(["unit", "kg", "g", "bundle"]),
  active: z.boolean(),
  publicationEligible: z.boolean(),
  trackStock: z.boolean(),
  allowsZeroStock: z.boolean(),
  linkedVariantId: z.uuid().nullable(),
  price: z.object({
    amountMinor: z.string().regex(/^(?:0|[1-9][0-9]{0,9})$/),
    currency: z.literal("CLP"),
  }).nullable(),
  priceSource: z.enum(["regular", "offer"]).nullable(),
  reasonCodes,
});

export const listingSummary = z.object({
  id: z.uuid(),
  businessId: z.uuid(),
  storeId: z.uuid(),
  version: positiveId,
  slug: z.string().min(1).max(96),
  title: z.string().min(1).refine(within(160)),
  state: listingStatus,
  variantCount: z.number().int().nonnegative(),
  reasonCodes,
});

export const listingDetail = listingSummary.extend({
  summary: z.string().refine(within(360)).nullable(),
  descriptionMarkdown: z.string().refine(within(12000)).nullable(),
  seoTitle: z.string().refine(within(70)).nullable(),
  seoDescription: z.string().refine(within(160)).nullable(),
  options: z.array(z.object({
    id: z.uuid(),
    name: z.string(),
    values: z.array(z.object({ id: z.uuid(), label: z.string() })),
  })).max(3),
  variants: z.array(z.object({
    id: z.uuid(),
    productId: positiveId,
    values: z.array(z.object({ optionId: z.uuid(), valueId: z.uuid() })).max(3),
    isActive: z.boolean(),
    weightGrams: z.number().int().positive().nullable(),
    dimensionsMm: dimensions.nullable(),
    product: skuCandidate,
  })).max(100),
}).refine(listing => listing.variants.every(variant => variant.productId === variant.product.id));

const editableOption = z.object({
  ref: z.uuid(),
  savedId: z.uuid().optional(),
  name: z.string().trim().min(1, required).refine(within(120), tooLong),
  values: z.array(z.object({
    ref: z.uuid(),
    savedId: z.uuid().optional(),
    label: z.string().trim().min(1, required).refine(within(120), tooLong),
  })).min(1, required).max(100, invalid),
});

const wholeNumberInput = z.string().refine(value => value === "" ||
  (/^[1-9][0-9]{0,9}$/.test(value) && Number(value) <= 2147483647),
"business:ecommerce.listing_positive_integer");

const editableVariant = z.object({
  savedId: z.uuid().optional(),
  productId: positiveId.or(z.literal("")).refine(Boolean, "business:ecommerce.listing_pick_sku"),
  assignments: z.record(z.uuid(), z.uuid().optional()),
  isActive: z.boolean(),
  weightGrams: wholeNumberInput,
  length: wholeNumberInput,
  width: wholeNumberInput,
  height: wholeNumberInput,
}).superRefine(({ length, width, height }, context) => {
  if ([length, width, height].some(Boolean) && ![length, width, height].every(Boolean)) {
    context.addIssue({ code: "custom", path: ["length"], message: "business:ecommerce.listing_dimensions_complete" });
  }
});

export const listingForm = z.object({
  slug: z.string().trim().min(1, required).max(96, tooLong)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "business:ecommerce.invalid_slug"),
  title: z.string().trim().min(1, required).refine(within(160), tooLong),
  summary: z.string().trim().refine(within(360), tooLong),
  descriptionMarkdown: z.string().trim().refine(within(12000), tooLong),
  seoTitle: z.string().trim().refine(within(70), tooLong),
  seoDescription: z.string().trim().refine(within(160), tooLong),
  options: z.array(editableOption).max(3, invalid),
  variants: z.array(editableVariant).min(1, required).max(100, invalid),
}).superRefine(({ options, variants }, context) => {
  const activeProducts = new Set<string>();
  const activeCombinations = new Set<string>();
  for (const [index, variant] of variants.entries()) {
    if (!variant.isActive) continue;
    const missing = options.filter(option =>
      !option.values.some(value => value.ref === variant.assignments[option.ref]));
    for (const option of missing) context.addIssue({
      code: "custom", path: ["variants", index, "assignments", option.ref],
      message: "business:ecommerce.listing_choose_option_value",
    });
    if (variant.productId && activeProducts.has(variant.productId)) {
      context.addIssue({
        code: "custom", path: ["variants", index, "productId"],
        message: "business:ecommerce.sku_already_linked",
      });
    }
    activeProducts.add(variant.productId);
    if (missing.length) continue;
    const combination = JSON.stringify(options.map(option => variant.assignments[option.ref]));
    if (activeCombinations.has(combination)) {
      context.addIssue({
        code: "custom", path: ["variants", index, "productId"],
        message: "business:ecommerce.variant_combination_conflict",
      });
    }
    activeCombinations.add(combination);
  }
});

export type ListingStatus = z.infer<typeof listingStatus>;
export type SkuCandidate = z.infer<typeof skuCandidate>;
export type ListingSummary = z.infer<typeof listingSummary>;
export type ListingDetail = z.infer<typeof listingDetail>;
export type ListingForm = z.infer<typeof listingForm>;
export type ListingOption = ListingForm["options"][number];
export type ListingVariant = ListingForm["variants"][number];
