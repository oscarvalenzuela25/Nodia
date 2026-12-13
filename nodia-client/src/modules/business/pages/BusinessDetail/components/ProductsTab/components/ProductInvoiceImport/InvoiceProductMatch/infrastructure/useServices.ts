import { useContext, useEffect, useState } from "react";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import useAuth from "../../../../../../../../../../hooks/useAuth";
import useAuthStore from "../../../../../../../../../../store/authStore";
import { notifyHttpError } from "../../../../../../../../../../config/httpFeedback";
import { canUseDemoMarketData } from "../../../../../../../../../../demo/demoQuerySync";
import { BusinessDemoCatalogContext } from "../../../../../../../../infrastructure/demoBusinessCatalogContext";
import { findMatchProducts, readMatchProduct } from "./services";

export function useInvoiceMatchProduct(businessId: string, productId: string | null) {
  const { user, isSessionActive } = useAuth();
  const sessionVersion = useAuthStore(state => state.sessionVersion);
  const local = useContext(BusinessDemoCatalogContext);
  const canInteract = local ? local.businessId === businessId && canUseDemoMarketData() : isSessionActive && !!user?.id && !!businessId;
  const scopeKey = JSON.stringify([local ? "demo" : user?.id, sessionVersion, businessId]);
  const selected = useQuery({
    queryKey: local ? ["demo", "business-products", businessId, "price-target", productId]
      : ["products", "invoice-match-snapshot", user?.id, sessionVersion, businessId, productId],
    queryFn: ({ signal }) => local ? local.read(local.businessId, productId!, signal) : readMatchProduct(businessId, productId!),
    enabled: canInteract && !!productId,
    staleTime: 0, refetchOnWindowFocus: false, retry: false,
    ...(local && { networkMode: "always" as const, meta: { errorNotification: "handled-locally" } }),
  });
  useEffect(() => { if (!local && selected.error) notifyHttpError(selected.error); }, [local, selected.error]);
  return { selected, canInteract, scopeKey };
}

export function useInvoiceMatchProducts(businessId: string, productId: string | null, searchByCatalog = false) {
  const { selected, canInteract, scopeKey } = useInvoiceMatchProduct(businessId, productId);
  const local = useContext(BusinessDemoCatalogContext);
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  useEffect(() => { const timer = setTimeout(() => setDebounced(search.trim()), 300); return () => clearTimeout(timer); }, [search]);
  const products = useInfiniteQuery({
    queryKey: local ? ["demo", "business-products", businessId, "price-options", debounced, searchByCatalog]
      : ["products", "invoice-match-options", scopeKey, businessId, debounced, searchByCatalog],
    initialPageParam: 1,
    queryFn: ({ pageParam, signal }) => local ? local.list({ page: pageParam, limit: 20, q: {
      business_id_eq: local.businessId, is_active_eq: true,
      ...(searchByCatalog ? { catalog_search: debounced } : { search: debounced }),
    } }, signal) : findMatchProducts(businessId, debounced, pageParam, searchByCatalog),
    getNextPageParam: page => page.meta.page < page.meta.total_pages ? page.meta.page + 1 : undefined,
    enabled: canInteract, retry: false,
    ...(local && { networkMode: "always" as const, meta: { errorNotification: "handled-locally" } }),
  });
  useEffect(() => { if (!local && products.error) notifyHttpError(products.error); }, [local, products.error]);
  const options = [...new Map(products.data?.pages.flatMap(page => page.data).filter(item => item.business_id === businessId).map(item => [item.id, item]) ?? []).values()];
  return { products, selected, options, setSearch, canInteract, scopeKey };
}
