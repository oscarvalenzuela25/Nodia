import { useQuery } from "@tanstack/react-query";
import type { StoreDetail } from "../adminSchemas";
import type { StoreScope } from "../types";
import { listDomains, listStaff, readStoreDetail } from "./adminServices";
import type { EcommerceStoreResponse } from "./services";
import { assertEcommerceSession, ecommerceKeys, useActiveEcommerce } from "./useServices";
import type { QueryClient } from "@tanstack/react-query";

const adminQuery = {
  networkMode: "always",
  retry: false,
  refetchOnWindowFocus: true,
} as const;

export function useStoreDetail(scope: StoreScope, visible = true) {
  const active = useActiveEcommerce(scope);
  return useQuery({
    ...adminQuery,
    enabled: active && visible,
    queryKey: ecommerceKeys.detail(scope),
    queryFn: ({ signal }) => {
      assertEcommerceSession(scope);
      return readStoreDetail(scope, signal);
    },
  });
}

export const verificationPollingMs = 60_000;

export function useStoreDomains(scope: StoreScope, pollingUntil: number) {
  const active = useActiveEcommerce(scope);
  return useQuery({
    ...adminQuery,
    enabled: active,
    queryKey: ecommerceKeys.domains(scope),
    queryFn: ({ signal }) => {
      assertEcommerceSession(scope);
      return listDomains(scope, signal);
    },
    refetchInterval: ({ state }) => {
      const remaining = pollingUntil - Date.now();
      return state.status === "success" && remaining > 0 && state.data?.some(domain => domain.verificationPending)
        ? Math.min(5_000, remaining) : false;
    },
  });
}

export function useStoreStaff(scope: StoreScope, cursor: string | undefined) {
  const active = useActiveEcommerce(scope);
  return useQuery({
    ...adminQuery,
    enabled: active,
    queryKey: [...ecommerceKeys.staff(scope), cursor],
    queryFn: ({ signal }) => {
      assertEcommerceSession(scope);
      return listStaff(scope, cursor, signal);
    },
  });
}

export function updateStoreDetailCache(client: QueryClient, scope: StoreScope, store: StoreDetail) {
  const source = client.setQueryData<StoreDetail>(ecommerceKeys.detail(scope), previous =>
    previous && BigInt(previous.version) > BigInt(store.version) ? previous : store);
  if (source) {
    client.setQueryData<EcommerceStoreResponse>(ecommerceKeys.store(scope), previous => ({
      ...previous,
      store: { id: source.id, businessId: source.businessId, displayName: source.displayName },
    }));
  }
  void client.invalidateQueries({ queryKey: ecommerceKeys.detail(scope), exact: true });
}
