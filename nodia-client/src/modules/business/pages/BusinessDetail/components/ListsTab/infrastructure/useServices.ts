import { queryOptions, useInfiniteQuery, useQuery } from "@tanstack/react-query";
import type { QueryClient } from "@tanstack/react-query";
import { CanceledError } from "axios";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { sileo } from "sileo";
import { notifyHttpError } from "../../../../../../../config/httpFeedback";
import { demoStorageErrorKey, notifyDemoChange } from "../../../../../../../demo/demoQuerySync";
import { isDemoPreviewEnabled } from "../../../../../../../routes/demoPolicy";
import useAuthStore, { hasActiveSession } from "../../../../../../../store/authStore";
import i18n from "../../../../../../../translate";
import type { CashScope } from "../../../../../infrastructure/cashTypes";
import { DemoShoppingListError } from "../../../../../infrastructure/demoShoppingListsSchema";
import * as accountShoppingListTransport from "./services";
import type { ShoppingListTransport } from "./services";
import { mergeListDetail } from "../listMarks";

export type ShoppingListScope = (CashScope & { demo?: never }) | (Omit<CashScope, "actorId"> & { demo: ShoppingListTransport });

const scopeKey = (scope: ShoppingListScope) => scope.demo
  ? ["demo", "business-shopping-lists", scope.sessionVersion, scope.businessId] as const
  : ["business-shopping-lists", scope.actorId, scope.sessionVersion, scope.businessId] as const;

export const shoppingListTransport = (scope: ShoppingListScope) => scope.demo ?? accountShoppingListTransport;

export const shoppingListKeys = {
  list: (scope: ShoppingListScope) => [...scopeKey(scope), "list"] as const,
  detail: (scope: ShoppingListScope, id: string) => [...scopeKey(scope), "detail", id] as const,
};

const ownsCurrentScope = (scope: ShoppingListScope, auth = useAuthStore.getState()) =>
  auth.sessionVersion === scope.sessionVersion && (scope.demo
    ? isDemoPreviewEnabled(auth.sessionStatus === "anonymous")
    : auth.user?.id === scope.actorId && auth.sessionStatus === "authenticated");

export const useOwnsListScope = (scope: ShoppingListScope) => useAuthStore(auth => ownsCurrentScope(scope, auth));

export const useHasListScope = (scope: ShoppingListScope) =>
  useAuthStore(auth => ownsCurrentScope(scope, auth) && (Boolean(scope.demo) || hasActiveSession(auth)));

export function notifyShoppingListError(scope: ShoppingListScope, error: unknown): void {
  if (!scope.demo) { notifyHttpError(error); return; }
  const key = error instanceof DemoShoppingListError ? error.key : demoStorageErrorKey(error);
  if (key) sileo.error({ title: i18n.t(key) });
}

export function invalidateShoppingListWrite(client: QueryClient, scope: ShoppingListScope, id?: string): void {
  if (scope.demo) { void notifyDemoChange(client); return; }
  void client.invalidateQueries({ queryKey: shoppingListKeys.list(scope) });
  if (id) void client.invalidateQueries({ queryKey: shoppingListKeys.detail(scope, id) });
}

export function useListScopeGuard(scope: ShoppingListScope) {
  const mounted = useRef(false);
  useLayoutEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);
  return useCallback(() => mounted.current && ownsCurrentScope(scope), [scope]);
}

function assertCurrentSession(scope: ShoppingListScope) {
  if (!ownsCurrentScope(scope)) throw new CanceledError("Shopping list scope changed");
}

export function useShoppingLists(scope: ShoppingListScope, page: number, limit: number, search: string) {
  const enabled = useHasListScope(scope);
  return useQuery({
    queryKey: [...shoppingListKeys.list(scope), page, limit, search],
    queryFn: ({ signal }) => {
      assertCurrentSession(scope);
      return shoppingListTransport(scope).readLists(scope.businessId, { page, limit, search: search || undefined }, signal);
    },
    enabled,
    placeholderData: previous => previous,
  });
}

export function shoppingListDetailOptions(scope: ShoppingListScope, id: string) {
  return queryOptions({
    queryKey: shoppingListKeys.detail(scope, id),
    queryFn: ({ signal }) => {
      assertCurrentSession(scope);
      return shoppingListTransport(scope).readList(scope.businessId, id, signal);
    },
    staleTime: 0,
    retry: false,
    structuralSharing: mergeListDetail,
  });
}

export function useShoppingListDetail(scope: ShoppingListScope, id: string | undefined, revalidateOnFocus = false) {
  const active = useHasListScope(scope);
  return useQuery({
    ...shoppingListDetailOptions(scope, id ?? ""),
    enabled: active && Boolean(id),
    refetchOnWindowFocus: revalidateOnFocus,
  });
}

export function useShoppingListCatalog(scope: ShoppingListScope, enabled: boolean) {
  const active = useHasListScope(scope);
  const [search, setSearch] = useState("");
  const [criteria, setCriteria] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => setCriteria(search.trim()), 300);
    return () => clearTimeout(timer);
  }, [search]);

  const query = useInfiniteQuery({
    queryKey: [...scopeKey(scope), "products", criteria],
    initialPageParam: 1,
    queryFn: ({ pageParam, signal }) => {
      assertCurrentSession(scope);
      return shoppingListTransport(scope).readListCatalog(scope.businessId, pageParam, criteria, signal);
    },
    getNextPageParam: page => page.meta.page < page.meta.total_pages ? page.meta.page + 1 : undefined,
    enabled: enabled && active,
  });
  return {
    isFetching: query.isFetching,
    isError: query.isError,
    error: query.error,
    refetch: query.refetch,
    hasNextPage: query.hasNextPage,
    fetchNextPage: query.fetchNextPage,
    setSearch,
    isSearching: search.trim() !== criteria,
    products: query.data?.pages.flatMap(page => page.data) ?? [],
  };
}
