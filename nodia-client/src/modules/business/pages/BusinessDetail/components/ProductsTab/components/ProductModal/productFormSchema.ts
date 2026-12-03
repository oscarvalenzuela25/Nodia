import { z } from "zod";
import { roundSalePrice } from "../../../../../../../../utils/salePrice";
import { MEASUREMENT_UNITS } from "../../../../../../infrastructure/measurementUnits";
import { normalizeProductAlias, productAliasFits } from "../../../../../../infrastructure/productAliases";
import { productCodeFits } from "../../../../../../infrastructure/productCodes";
import { parseStockQuantity } from "../../../../../../infrastructure/productStock";
import { barcodeValue } from "../../../../../../infrastructure/salesPolicies";
import type { ProductEntity } from "../../../../../../infrastructure/types";
import { PRODUCT_PRICE_MAX } from "./productPricing";

const integerMoney = z.number().int().min(0).max(PRODUCT_PRICE_MAX);
export const productFormSchema = z.object({
  code: z.string().trim().refine(productCodeFits).nullable().transform((value) => value || null), name: z.string().trim().min(1).refine(value => [...value].length <= 255),
  alias: z.string().nullable().refine(productAliasFits).transform(normalizeProductAlias),
  measurement_unit: z.enum(MEASUREMENT_UNITS),
  barcode: z.string().nullable().refine((value) => { if (value === null) return true; try { return barcodeValue(value) === value; } catch { return false; } }),
  cost_price: integerMoney, cost_price_tax: integerMoney, sale_price: integerMoney.transform((value, context) => {
    const rounded = roundSalePrice(value);
    if (rounded === null) { context.addIssue({ code: "custom" }); return z.NEVER; }
    return rounded;
  }),
  offer_price: integerMoney.nullable(), is_offer_enabled: z.boolean(),
  track_stock: z.boolean(), allow_zero_stock_sales: z.boolean(), stock: z.string(),
  provider_id: z.string().optional().nullable(), is_active: z.boolean(), is_publish: z.boolean(),
  expected_version: z.number().int().positive().optional(),
}).refine((value) => !value.is_offer_enabled || value.offer_price !== null, { path: ["offer_price"] })
  .transform(({ stock, ...data }, context) => {
    const balance = data.track_stock ? parseStockQuantity(stock) : null;
    if (data.track_stock && balance === null) {
      context.addIssue({ code: "custom", path: ["stock"] });
      return z.NEVER;
    }
    return { ...data, ...(balance === null ? {} : { stock: balance }) };
  });
export type ProductFormValues = z.infer<typeof productFormSchema>;
export type ProductFormInput = z.input<typeof productFormSchema>;

export const productFormDefaults = (product?: ProductEntity | null, initialBarcode?: string): ProductFormInput => ({
  code: product?.code ?? null, name: product?.name ?? "", alias: product?.alias ?? null, barcode: product ? product.barcode ?? null : initialBarcode ?? null, measurement_unit: product?.measurement_unit ?? "unit",
  cost_price: product?.cost_price ?? 0, cost_price_tax: product?.cost_price_tax ?? 0,
  sale_price: product?.sale_price ?? 0,
  offer_price: product ? product.offer_price ?? null : 0, is_offer_enabled: product?.is_offer_enabled ?? false,
  track_stock: product ? product.track_stock === true : true,
  allow_zero_stock_sales: product?.allow_zero_stock_sales === true,
  stock: product ? String(product.stock) : "0",
  provider_id: product?.provider_id ?? null, is_active: product?.is_active ?? true, is_publish: product?.is_publish === true,
});
