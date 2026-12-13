import { keepPreviousData, useQuery } from "@tanstack/react-query";
import type { StoreScope } from "../types";
import { listCollections, readAttributes, readCollection, readListingAttributes } from "./organizationServices";
import { assertEcommerceSession, ecommerceKeys, useActiveEcommerce } from "./useServices";

const queryOptions = { networkMode: "always", retry: false, refetchOnWindowFocus: true } as const;

export function useCollections(scope: StoreScope, q: string, cursor?: string) {
  const enabled = useActiveEcommerce(scope);
  return useQuery({
    ...queryOptions, enabled,
    queryKey: [...ecommerceKeys.collectionList(scope), q, cursor],
    placeholderData: keepPreviousData,
    queryFn: ({ signal }) => {
      assertEcommerceSession(scope);
      return listCollections(scope, q, cursor, signal);
    },
  });
}

export function useCollection(scope: StoreScope, id: string, preview = false) {
  const enabled = useActiveEcommerce(scope);
  return useQuery({
    ...queryOptions, enabled,
    queryKey: [...ecommerceKeys.collection(scope, id), preview ? "preview" : "draft"],
    queryFn: ({ signal }) => {
      assertEcommerceSession(scope);
      return readCollection(scope, id, preview, signal);
    },
  });
}

export function useAttributes(scope: StoreScope) {
  const enabled = useActiveEcommerce(scope);
  return useQuery({
    ...queryOptions, enabled,
    queryKey: ecommerceKeys.attributes(scope),
    queryFn: ({ signal }) => {
      assertEcommerceSession(scope);
      return readAttributes(scope, signal);
    },
  });
}

export function useListingAttributes(scope: StoreScope, listingId: string) {
  const enabled = useActiveEcommerce(scope);
  return useQuery({
    ...queryOptions, enabled,
    queryKey: [...ecommerceKeys.attributes(scope), listingId],
    queryFn: async ({ signal }) => {
      assertEcommerceSession(scope);
      const [catalog, current] = await Promise.all([
        readAttributes(scope, signal), readListingAttributes(scope, listingId, signal),
      ]);
      if (catalog.draftVersion !== current.draftVersion) throw new Error("Ecommerce attribute draft changed while loading");
      return { catalog, current };
    },
  });
}
