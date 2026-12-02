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
const image = z.object({
  id: z.string().min(1),
  position: z.literal(1),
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
    price_update_divisor: z.number(),
    version: amount,
    publication_version: amount,
    created_at: z.iso.datetime({ offset: true }),
    updated_at: z.iso.datetime({ offset: true }),
  }),
  business: z.object({ id: businessId, name: z.string() }),
  provider: z.object({ id: entityId, name: z.string() }).nullable(),
  images: z.array(image).max(1),
});

export type ProductDetailData = z.infer<typeof detailSchema>;
export type DetailCover = z.infer<typeof image>;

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
    apiPath(`/businesses/${encodeURIComponent(businessId)}/products/${encodeURIComponent(productId)}/detail`),
    { signal },
  );
  const detail = detailSchema.parse(data);
  if (detail.business.id !== businessId || detail.product.business_id !== businessId || detail.product.id !== productId ||
      (detail.provider && detail.provider.id !== detail.product.provider_id)) {
    throw new Error("Invalid product detail scope");
  }
  return detail;
}
