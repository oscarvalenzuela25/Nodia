import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { CanceledError } from "axios";
import useAuthStore, { hasActiveSession } from "../../../../../../../store/authStore";
import {
  getEcommerceCategory, getEcommerceDraft, getEcommerceStore, listEcommerceCategories,
} from "./services";
import type { CategoryFilter, EcommerceScope, StoreScope } from "../types";

const scopeKey = ({ actorId, sessionVersion, businessId, delegated }: EcommerceScope) => {
  const businessScope = ["ecommerce", actorId, sessionVersion, businessId] as const;
  return delegated ? [...businessScope, "delegated"] as const : businessScope;
};

export const ecommerceKeys = {
  store: (scope: EcommerceScope) => [...scopeKey(scope), "store"] as const,
  detail: (scope: StoreScope) => [...scopeKey(scope), scope.storeId, "detail"] as const,
  inventory: (scope: StoreScope) => [...scopeKey(scope), scope.storeId, "inventory"] as const,
  domains: (scope: StoreScope) => [...scopeKey(scope), scope.storeId, "domains"] as const,
  staff: (scope: StoreScope) => [...scopeKey(scope), scope.storeId, "staff"] as const,
  listings: (scope: StoreScope) => [...scopeKey(scope), scope.storeId, "listings"] as const,
  listing: (scope: StoreScope, id: string) => [...scopeKey(scope), scope.storeId, "listing", id] as const,
  skuCandidates: (scope: StoreScope) => [...scopeKey(scope), scope.storeId, "sku-candidates"] as const,
  draft: (scope: StoreScope) => [...scopeKey(scope), scope.storeId, "draft"] as const,
  categories: (scope: StoreScope) => [...scopeKey(scope), "categories", scope.storeId] as const,
  category: (scope: StoreScope, id: string) => [...scopeKey(scope), scope.storeId, "category", id] as const,
  collectionList: (scope: StoreScope) => [...scopeKey(scope), scope.storeId, "collections"] as const,
  collection: (scope: StoreScope, id: string) => [...scopeKey(scope), scope.storeId, "collection", id] as const,
  attributes: (scope: StoreScope) => [...scopeKey(scope), scope.storeId, "attributes"] as const,
};

export function ownsEcommerceSession(scope: EcommerceScope, auth = useAuthStore.getState()) {
  return auth.sessionVersion === scope.sessionVersion && auth.user?.id === scope.actorId
    && auth.sessionStatus === "authenticated" && Boolean(auth.token);
}

export function useActiveEcommerce(scope: EcommerceScope) {
  return useAuthStore(auth => ownsEcommerceSession(scope, auth) && hasActiveSession(auth));
}

export function assertEcommerceSession(scope: EcommerceScope) {
  if (!ownsEcommerceSession(scope) || !hasActiveSession(useAuthStore.getState())) {
    throw new CanceledError("Ecommerce session changed");
  }
}

const privateQuery = {
  networkMode: "always",
  staleTime: 30_000,
  retry: false,
  refetchOnWindowFocus: false,
} as const;

export function useEcommerceStore(scope: EcommerceScope) {
  const canRead = useActiveEcommerce(scope);
  const query = useQuery({
    ...privateQuery,
    queryKey: ecommerceKeys.store(scope),
    refetchOnMount: "always",
    queryFn: ({ signal }) => {
      assertEcommerceSession(scope);
      return getEcommerceStore(scope, signal);
    },
    enabled: canRead,
  });
  return { query, canRead };
}

export function useEcommerceDraft(scope: StoreScope, visible: boolean) {
  const active = useActiveEcommerce(scope);
  return useQuery({
    ...privateQuery,
    queryKey: ecommerceKeys.draft(scope),
    queryFn: ({ signal }) => {
      assertEcommerceSession(scope);
      return getEcommerceDraft(scope, signal);
    },
    enabled: active && visible,
  });
}

export function useEcommerceCategories(scope: StoreScope, filters: CategoryFilter) {
  const active = useActiveEcommerce(scope);
  return useQuery({
    ...privateQuery,
    queryKey: [...ecommerceKeys.categories(scope), filters],
    refetchOnMount: "always",
    queryFn: ({ signal }) => {
      assertEcommerceSession(scope);
      return listEcommerceCategories(scope, filters, signal);
    },
    enabled: active,
    placeholderData: keepPreviousData,
  });
}

export function useEcommerceCategoryReview(scope: StoreScope, id: string) {
  return useQuery({
    ...privateQuery,
    queryKey: ecommerceKeys.category(scope, id),
    queryFn: ({ signal }) => {
      assertEcommerceSession(scope);
      return getEcommerceCategory(scope, id, signal);
    },
    enabled: false,
  });
}
