import { useContext, useEffect } from "react";
import { skipToken, useInfiniteQuery } from "@tanstack/react-query";
import { sileo } from "sileo";
import { z } from "zod";
import { claimHttpErrorNotification } from "../../../config/httpFeedback";
import { canUseDemoMarketData, demoStorageErrorKey } from "../../../demo/demoQuerySync";
import useAuth from "../../../hooks/useAuth";
import i18n from "../../../translate";
import { BusinessDemoCatalogContext } from "./demoBusinessCatalogContext";
import { MEASUREMENT_UNITS } from "./measurementUnits";
import { productLogKeys } from "./queryKeys";
import { getProductLogs } from "./services";
import type { GetProductLogsResponse } from "./types";

const pageSize = 20;
const priceFields = z.array(z.enum(["sale_price", "cost_price", "cost_price_tax"]));
const historyPage = z.object({
  data: z.array(z.object({
    id: z.string().min(1),
    product_id: z.string().min(1),
    code: z.string().nullable(),
    measurement_unit: z.enum(MEASUREMENT_UNITS).optional(),
    barcode: z.string().nullish(),
    offer_price: z.int().nullish(),
    is_offer_enabled: z.boolean().nullish(),
    has_stock: z.boolean().nullish(),
    track_stock: z.boolean().nullish(),
    allow_zero_stock_sales: z.boolean().nullish(),
    price_update_rule: z.object({ target_product_id: z.string().min(1), fields: priceFields }).nullish(),
    price_update_divisor: z.number().nullish(),
    ocr_price_division: z.object({ divisor: z.number(), fields: priceFields }).nullish(),
    ocr_stock_multiplier: z.number().positive().refine(value => value !== 1).nullish(),
    is_publish: z.boolean().nullish(),
    product_version: z.int().positive().nullish(),
    event_type: z.string().optional(),
    source: z.string().optional(),
    changed_fields: z.array(z.string()).optional(),
    image_id: z.string().nullish(),
    name: z.string(),
    alias: z.string().nullish(),
    cost_price: z.int(),
    cost_price_tax: z.int(),
    sale_price: z.int(),
    stock: z.number(),
    created_at: z.iso.datetime({ offset: true }),
    updated_at: z.iso.datetime({ offset: true }),
  })).max(pageSize),
  meta: z.object({ page: z.int().positive(), limit: z.literal(pageSize), total_items: z.int().nonnegative(), total_pages: z.int().nonnegative() }),
});

export function useProductHistory(businessId: string, productId: string) {
  const catalog = useContext(BusinessDemoCatalogContext);
  const { user, sessionVersion, isSessionActive } = useAuth();
  const enabled = Boolean(businessId && productId && (catalog
    ? catalog.businessId === businessId && canUseDemoMarketData()
    : isSessionActive && user?.id));
  const query = useInfiniteQuery({
    queryKey: catalog
      ? ["demo", "product-history", businessId, productId, sessionVersion]
      : [...productLogKeys.all, "history", businessId, productId, user?.id, sessionVersion],
    initialPageParam: 1,
    queryFn: enabled ? async ({ pageParam, signal }) => {
      const page = await (catalog
        ? catalog.listHistory(businessId, productId, pageParam, pageSize, signal)
        : getProductLogs({
          page: pageParam,
          limit: pageSize,
          includes: false,
          q: { product_id_eq: productId, s: "created_at desc" },
        }, signal));
      const parsed = historyPage.safeParse(page);
      if (!parsed.success || parsed.data.meta.page !== pageParam ||
          parsed.data.meta.total_pages !== Math.ceil(parsed.data.meta.total_items / pageSize) ||
          parsed.data.data.some(log => log.product_id !== productId)) {
        throw new Error("Invalid product history response");
      }
      return parsed.data satisfies GetProductLogsResponse;
    } : skipToken,
    getNextPageParam: ({ meta }) => meta.page < meta.total_pages ? meta.page + 1 : undefined,
    retry: false,
    ...(catalog && { networkMode: "always", meta: { errorNotification: "handled-locally" } }),
  });

  const { error } = query;
  useEffect(() => {
    if (!catalog || !error || !canUseDemoMarketData()) return;
    const key = catalog.errorKey(error) ?? demoStorageErrorKey(error);
    if (key && claimHttpErrorNotification(error)) sileo.error({ title: i18n.t(key) });
  }, [catalog, error]);

  return query;
}
