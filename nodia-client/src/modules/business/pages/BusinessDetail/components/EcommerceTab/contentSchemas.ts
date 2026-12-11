import { z } from "zod";

const color = z.string().regex(/^#[0-9a-f]{6}$/i, "business:ecommerce.invalid_brand_color");
const version = z.string().regex(/^[1-9]\d{0,18}$/);
const title = z.string().max(120);
const textSection = z.object({ title, text: z.string().max(4000) });
const imagePath = /^\/media\/([0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})\/[0-9a-f]{64}$/;
const image = z.object({
  path: z.string().regex(imagePath),
  altText: z.string().max(180),
  width: z.number().int().min(1).max(1024),
  height: z.number().int().min(1).max(1024),
});
const previewProduct = z.object({
  id: z.uuid(),
  slug: z.string().max(96).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  title: z.string().min(1).max(160),
  priceFrom: z.object({ amountMinor: z.string().regex(/^(0|[1-9]\d{0,18})$/), currency: z.literal("CLP") }).nullable(),
});

function supportedLocale(value: string) {
  try {
    return Intl.NumberFormat.supportedLocalesOf(value).length === 1;
  } catch {
    return false;
  }
}

export const appearance = z.object({
  background: color,
  accent: color,
  logoId: z.uuid().nullable(),
  heroId: z.uuid().nullable(),
});
export type StoreAppearance = z.infer<typeof appearance>;
export const defaultAppearance: StoreAppearance = {
  background: "#fbfaf7", accent: "#424037", logoId: null, heroId: null,
};

export const contentPreview = z.object({
  businessId: z.uuid(),
  storeId: z.uuid(),
  draftVersion: version,
  storeVersion: version,
  projection: z.object({
    displayName: title,
    templateKey: z.literal("standard"),
    templateVersion: z.literal(1),
    locale: z.string().max(16).refine(supportedLocale),
    currency: z.string().regex(/^[A-Z]{3}$/),
    timeZone: z.string().max(64),
    theme: z.object({ background: color, accent: color, logo: image.nullable().optional() }),
    content: z.object({
      home: textSection.extend({ hero: image.nullable().optional() }),
      products: textSection,
      about: textSection.nullable(),
      contact: textSection.extend({
        email: z.string().max(254), phone: z.string().max(40), address: z.string().max(250), hours: z.string().max(250),
      }).nullable().optional(),
      faq: z.object({
        title,
        items: z.array(z.object({ question: z.string().max(200), answer: z.string().max(2000) })).max(50),
      }).nullable().optional(),
    }),
  }),
  issues: z.record(z.string(), z.string()),
  catalog: z.array(previewProduct).max(6).default([]),
});

const contentRevision = z.object({
  id: z.uuid(),
  revision: version,
  draftVersion: version.nullable(),
  publishedAt: z.iso.datetime({ offset: true }),
  restoredFromId: z.uuid().nullable().optional(),
});

export const contentPublications = z.object({
  businessId: z.uuid(),
  storeId: z.uuid(),
  draftVersion: version,
  storeVersion: version,
  current: contentRevision.nullable(),
  history: z.array(contentRevision),
});

export const contentPublicationResult = z.object({
  businessId: z.uuid(),
  storeId: z.uuid(),
  requestKey: z.uuid(),
  publication: contentRevision,
});

export const brandImages = z.object({
  items: z.array(image.extend({ id: z.uuid(), listingTitle: z.string().max(160) })).max(12),
  nextCursor: z.string().nullable(),
});

export type StorePreview = z.infer<typeof contentPreview>["projection"];
export type ContentRevision = z.infer<typeof contentRevision>;
export type PreviewProduct = z.infer<typeof previewProduct>;
export type ContentPublicationResult = z.infer<typeof contentPublicationResult>;
export type BrandImage = z.infer<typeof image>;

export function imageIdFromPath(path: string) {
  return imagePath.exec(path)?.[1];
}

const hostnameLabel = "[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?";
const hostname = new RegExp("^(?=.{1,253}$)(?:" + hostnameLabel + "\\.)+[a-z](?:[a-z0-9-]{0,61}[a-z0-9])?$", "i");

export function storefrontHref(store: {
  state: string; hasPublication: boolean; canonicalHostname: string | null;
}) {
  if ((store.state === "active" || store.state === "paused") && store.hasPublication
    && store.canonicalHostname && hostname.test(store.canonicalHostname)) {
    return "https://" + store.canonicalHostname + "/";
  }
}
