import { keepPreviousData, useQuery } from "@tanstack/react-query";
import type { StoreScope } from "../types";
import { listEcommerceListings, listSkuCandidates, readEcommerceListing } from "./listingServices";
import type { ListingFilter } from "./listingServices";
import { assertEcommerceSession, ecommerceKeys, useActiveEcommerce } from "./useServices";

const catalogQuery = { networkMode: "always", retry: false, refetchOnWindowFocus: true } as const;

export function useEcommerceListings(scope: StoreScope, filters: ListingFilter) {
  const enabled = useActiveEcommerce(scope);
  return useQuery({
    ...catalogQuery,
    enabled,
    queryKey: [...ecommerceKeys.listings(scope), filters],
    placeholderData: keepPreviousData,
    queryFn: ({ signal }) => {
      assertEcommerceSession(scope);
      return listEcommerceListings(scope, filters, signal);
    },
  });
}

export function useEcommerceListing(scope: StoreScope, id: string) {
  const enabled = useActiveEcommerce(scope);
  return useQuery({
    ...catalogQuery,
    enabled,
    queryKey: ecommerceKeys.listing(scope, id),
    queryFn: ({ signal }) => {
      assertEcommerceSession(scope);
      return readEcommerceListing(scope, id, signal);
    },
  });
}

export function useSkuCandidates(scope: StoreScope, q: string, cursor: string | undefined, readable: boolean) {
  const enabled = useActiveEcommerce(scope);
  return useQuery({
    ...catalogQuery,
    enabled: enabled && readable,
    queryKey: [...ecommerceKeys.skuCandidates(scope), q, cursor],
    placeholderData: keepPreviousData,
    queryFn: ({ signal }) => {
      assertEcommerceSession(scope);
      return listSkuCandidates(scope, q, cursor, signal);
    },
  });
}
