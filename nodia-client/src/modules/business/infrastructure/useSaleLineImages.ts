import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import useAuth from "../../../hooks/useAuth";
import useAuthStore from "../../../store/authStore";
import { demoSaleQueryOptions, notifySaleError, useDemoSalePort } from "./demoSalePort";
import { getProducts } from "./services";
import type { CartLine } from "./salesTypes";
import type { ProductWithLocalPhoto } from "./types";

type Image = { id: string; url?: string; localPhoto?: Blob } | null;
export type SaleLineImages = Record<string, Image>;
const FRESH_MS = 30_000;

function imageFor(product: ProductWithLocalPhoto): Image {
  return product.localPhoto ? { id: product.id, localPhoto: product.localPhoto } : product.image ?? null;
}

/** Images are presentation metadata; prices and quantities remain frozen in each cart. */
export function useSaleLineImages(businessId: string, lines: CartLine[]) {
  const demo = useDemoSalePort();
  const { user, sessionVersion, isSessionActive } = useAuth();
  const actorId = user?.id ?? "";
  const enabled = Boolean(businessId && (demo ? demo.isCurrent() : isSessionActive && actorId));
  const client = useQueryClient();
  const ids = [...new Set(lines.map((line) => line.product_id))].sort();
  const prefix = [...(demo ? ["demo"] : []), "products", "pos-line-images", actorId, sessionVersion, businessId] as const;
  const key = (id: string) => [...prefix, "product", id] as const;
  const current = () => useAuthStore.getState().sessionVersion === sessionVersion &&
    (demo ? demo.isCurrent() : useAuthStore.getState().user?.id === actorId);
  const known = (id: string) => {
    const state = client.getQueryState<{ image: Image }>(key(id));
    return state?.data && !state.isInvalidated && Date.now() - state.dataUpdatedAt < FRESH_MS ? state.data : undefined;
  };
  const remember = (product: ProductWithLocalPhoto) => {
    if (current() && product.business_id === businessId) client.setQueryData(key(product.id), { image: imageFor(product) });
  };
  const query = useQuery({
    queryKey: [...(demo ? ["demo"] : []), "products", "pos-line-images", actorId, sessionVersion, businessId, "selection", ids],
    enabled: enabled && ids.length > 0,
    ...(demo && demoSaleQueryOptions),
    staleTime: FRESH_MS, retry: false, refetchOnWindowFocus: false,
    initialData: () => ids.length && ids.every((id) => known(id)) ? Object.fromEntries(ids.map((id) => [id, known(id)!.image])) as SaleLineImages : undefined,
    queryFn: async (context): Promise<SaleLineImages> => {
      const images: SaleLineImages = {};
      const missing = ids.filter((id) => { const found = known(id); if (found) images[id] = found.image; return !found; });
      for (let start = 0; start < missing.length; start += 100) {
        const batch = missing.slice(start, start + 100);
        const params = { page: 1, limit: 100, includes: true, q: { business_id_eq: businessId, id_in: batch.join(",") } };
        const response = await (demo ? demo.getProducts(params, context.signal) : getProducts(params));
        if (!response || !Array.isArray(response.data) || response.data.some((product) => product.business_id !== businessId || !batch.includes(product.id))) throw new Error("invalid_sale_line_images");
        for (const product of response.data) { images[product.id] = imageFor(product); remember(product); }
        for (const id of batch) if (!(id in images)) { images[id] = null; if (current()) client.setQueryData(key(id), { image: null }); }
      }
      return images;
    },
  });
  useEffect(() => { if (query.error) notifySaleError(demo, query.error); }, [demo, query.error]);
  return { images: enabled ? query.data ?? {} : {}, remember, isLoading: query.isLoading, isError: query.isError, isFetching: query.isFetching, retry: () => query.refetch() };
}
