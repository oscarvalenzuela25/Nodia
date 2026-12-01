import { createContext, useContext } from "react";
import { sileo } from "sileo";
import { notifyHttpError } from "../../../config/httpFeedback";
import i18n from "../../../translate";
import type { Sale, SaleMutation, SaleReceipt, SalesParams, SalesResponse, SalesSummary, TopProducts } from "./salesTypes";
import type { GetProductsParams, GetProductsResponse, ProductEntity } from "./types";

export interface DemoSalePort {
  isCurrent: () => boolean;
  errorKey: (error: unknown) => string | undefined;
  getProducts: (params: GetProductsParams, signal?: AbortSignal) => Promise<GetProductsResponse>;
  getProduct: (businessId: string, id: string, signal?: AbortSignal) => Promise<ProductEntity>;
  getProductByBarcode: (businessId: string, barcode: string) => Promise<ProductEntity | null>;
  getSale: (businessId: string, id: string, signal?: AbortSignal) => Promise<Sale>;
  getSales: (businessId: string, params: SalesParams, signal?: AbortSignal) => Promise<SalesResponse>;
  getSaleReceipt: (businessId: string, key: string) => Promise<SaleReceipt>;
  mutateSale: (businessId: string, command: SaleMutation) => Promise<Sale>;
  getSalesSummary: (businessId: string, params: Pick<SalesParams, "from" | "to_exclusive">, signal?: AbortSignal) => Promise<SalesSummary>;
  getTopProducts: (businessId: string, params: Pick<SalesParams, "from" | "to_exclusive"> & { metric: TopProducts["metric"]; limit: number }, signal?: AbortSignal) => Promise<TopProducts>;
}

export const DemoSaleContext = createContext<DemoSalePort | null>(null);
export const useDemoSalePort = () => useContext(DemoSaleContext);

export const demoSaleQueryOptions = { networkMode: "always", meta: { errorNotification: "handled-locally" } } as const;

export function notifySaleError(demo: DemoSalePort | null, error: unknown) {
  if (!demo) { notifyHttpError(error); return; }
  if (!demo.isCurrent()) return;
  const key = demo.errorKey(error);
  if (key) sileo.error({ title: i18n.t(key) });
}
