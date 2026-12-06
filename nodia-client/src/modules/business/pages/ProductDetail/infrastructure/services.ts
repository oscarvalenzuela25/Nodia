import { isAxiosError } from "axios";
import { z } from "zod";
import { mainInstance } from "../../../../../config/api";
import { apiPath } from "../../../../../config/apiPath";
import { MEASUREMENT_UNITS } from "../../../infrastructure/measurementUnits";

const entityId = z.string().regex(/^[1-9]\d{0,18}$/);
const businessId = z.string().regex(/^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i);
const priceFields = z.array(z.enum(["sale_price", "cost_price", "cost_price_tax"]));
const nullableText = z.string().nullable();
const amount = z.number().int().nonnegative();
const revision = z.number().int().positive();
export const productGalleryLimit = 10;
const image = z.object({
  id: z.uuid(),
  position: z.number().int().min(1).max(productGalleryLimit),
  url: z.url({ protocol: /^https?$/ }),
  mime_type: z.string(),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  byte_size: z.number().int().positive(),
});

const detailSchema = z.object({
  product: z.object({
    id: entityId,
    business_id: businessId,
    provider_id: entityId.nullable(),
    code: nullableText,
    barcode: nullableText,
    name: z.string().min(1),
    alias: nullableText,
    measurement_unit: z.enum(MEASUREMENT_UNITS),
    cost_price: amount,
    cost_price_tax: amount,
    sale_price: amount,
    offer_price: amount.nullable(),
    is_offer_enabled: z.boolean(),
    effective_price: nullableText,
    price_source: z.enum(["regular", "offer"]).nullable(),
    stock: z.number(),
    has_stock: z.boolean().nullable(),
    track_stock: z.boolean(),
    allow_zero_stock_sales: z.boolean(),
    is_active: z.boolean(),
    is_publish: z.boolean(),
    price_update_rule: z.object({ target_product_id: entityId, fields: priceFields }).nullable(),
    ocr_price_division: z.object({ divisor: z.number(), fields: priceFields }).nullable(),
    ocr_stock_multiplier: z.number().positive().refine(value => value !== 1).nullish(),
    price_update_divisor: z.number(),
    version: amount,
    publication_version: amount,
    created_at: z.iso.datetime({ offset: true }),
    updated_at: z.iso.datetime({ offset: true }),
  }),
  business: z.object({ id: businessId, name: z.string() }),
  provider: z.object({ id: entityId, name: z.string() }).nullable(),
  images: z.array(image).max(productGalleryLimit).refine(
    (images) => images.every((entry, index) => entry.position === index + 1)
      && new Set(images.map(({ id }) => id)).size === images.length,
  ),
});

export type ProductDetailData = z.infer<typeof detailSchema>;
export type DetailCover = z.infer<typeof image>;

const changesSchema = z.strictObject({
  code: nullableText,
  name: z.string().min(1),
  alias: nullableText,
  barcode: nullableText,
  measurement_unit: z.enum(MEASUREMENT_UNITS),
  provider_id: entityId.nullable(),
  cost_price: amount,
  cost_price_tax: amount,
  sale_price: amount,
  offer_price: amount.nullable(),
  is_offer_enabled: z.boolean(),
  track_stock: z.boolean(),
  allow_zero_stock_sales: z.boolean(),
  stock: z.number(),
  is_active: z.boolean(),
  is_publish: z.boolean(),
  price_update_target_expected_version: revision,
}).partial();

export type ProductDetailChanges = z.infer<typeof changesSchema>;

export const detailCommandSchema = z.strictObject({
  request_key: z.uuidv4(),
  expected_version: revision,
  expected_publication_version: revision.optional(),
  changes: changesSchema.optional(),
  image_ids: z.array(z.uuid()).max(productGalleryLimit).optional(),
});

export type ProductDetailCommand = z.infer<typeof detailCommandSchema>;

const committed = z.object({
  request_key: z.uuidv4(),
  status: z.literal("committed"),
  result: z.object({ product_id: entityId, version: revision, publication_version: revision }),
});
const receiptSchema = z.discriminatedUnion("status", [
  committed,
  z.object({ request_key: z.uuidv4(), status: z.literal("unconfirmed") }),
]);

const attemptSchema = z.object({
  id: z.uuid(),
  product_id: entityId,
  status: z.enum(["pending", "uploading", "ready", "pending_delete", "deleted", "failed"]),
});

function detailPath(businessId: string, productId: string) {
  return apiPath(`/businesses/${encodeURIComponent(businessId)}/products/${encodeURIComponent(productId)}/detail`);
}

function imagePath(businessId: string, productId: string, imageId?: string) {
  return `${detailPath(businessId, productId)}/image-uploads${imageId ? `/${encodeURIComponent(imageId)}` : ""}`;
}

function parseAttempt(data: unknown, productId: string, expectedId?: string) {
  const attempt = attemptSchema.parse(data);
  if (attempt.product_id !== productId || (expectedId && attempt.id !== expectedId)) {
    throw new Error("Invalid product gallery upload scope");
  }
  return attempt;
}

export async function reserveDetailImage(businessId: string, productId: string, requestKey: string, expectedVersion: number) {
  const { data } = await mainInstance.post<unknown>(imagePath(businessId, productId), {
    request_key: requestKey,
    expected_product_version: expectedVersion,
  });
  return parseAttempt(data, productId);
}

export async function uploadDetailImage(businessId: string, productId: string, imageId: string, file: File) {
  const form = new FormData();
  form.set("file", file);
  const { data } = await mainInstance.put<unknown>(`${imagePath(businessId, productId, imageId)}/content`, form);
  return parseAttempt(data, productId, imageId);
}

export async function observeDetailImage(businessId: string, productId: string, imageId: string) {
  const { data } = await mainInstance.get<unknown>(imagePath(businessId, productId, imageId));
  return parseAttempt(data, productId, imageId);
}

export async function putProductDetail(businessId: string, productId: string, command: ProductDetailCommand) {
  const { data } = await mainInstance.put<unknown>(detailPath(businessId, productId), command);
  const receipt = committed.parse(data);
  if (receipt.request_key !== command.request_key || receipt.result.product_id !== productId) {
    throw new Error("Invalid product detail commit receipt");
  }
  return receipt;
}

export async function recoverProductDetail(businessId: string, productId: string, requestKey: string) {
  const { data } = await mainInstance.get<unknown>(
    `${detailPath(businessId, productId)}/changes/${encodeURIComponent(requestKey)}`,
  );
  const receipt = receiptSchema.parse(data);
  if (receipt.request_key !== requestKey || (receipt.status === "committed" && receipt.result.product_id !== productId)) {
    throw new Error("Invalid product detail recovery receipt");
  }
  return receipt;
}

export function productDetailTarget(business: string | undefined, product: string | undefined) {
  const validBusiness = businessId.safeParse(business);
  const validProduct = entityId.safeParse(product);
  if (!validBusiness.success || !validProduct.success) return null;
  return { businessId: validBusiness.data.toLowerCase(), productId: validProduct.data };
}

export function isProductDetailUnavailable(error: unknown) {
  return isAxiosError(error) && [401, 403, 404].includes(error.response?.status ?? 0);
}

export async function getProductDetail(businessId: string, productId: string, signal: AbortSignal): Promise<ProductDetailData> {
  const { data } = await mainInstance.get<unknown>(
    detailPath(businessId, productId),
    { signal, params: { gallery: "full" } },
  );
  const detail = detailSchema.parse(data);
  if (detail.business.id !== businessId || detail.product.business_id !== businessId || detail.product.id !== productId ||
      (detail.provider && detail.provider.id !== detail.product.provider_id)) {
    throw new Error("Invalid product detail scope");
  }
  return detail;
}
