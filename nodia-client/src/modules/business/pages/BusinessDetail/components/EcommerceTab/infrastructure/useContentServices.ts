import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { listBrandImages, readBrandImage, readContentPreview, readContentPublications } from "./contentServices";
import { assertEcommerceSession, ecommerceKeys, useActiveEcommerce } from "./useServices";
import type { StoreScope } from "../types";

const privateRead = { retry: false, networkMode: "always" } as const;
export const contentPublicationKey = (scope: StoreScope) => [...ecommerceKeys.draft(scope), "publications"] as const;

export function useContentPublications(scope: StoreScope, visible: boolean) {
  const active = useActiveEcommerce(scope);
  return useQuery({
    ...privateRead,
    queryKey: contentPublicationKey(scope),
    enabled: active && visible,
    queryFn: ({ signal }) => {
      assertEcommerceSession(scope);
      return readContentPublications(scope, signal);
    },
  });
}

export function useContentPreview(scope: StoreScope, draftVersion: string, storeVersion: string, visible: boolean) {
  const active = useActiveEcommerce(scope);
  return useQuery({
    ...privateRead,
    queryKey: [...ecommerceKeys.draft(scope), "preview", draftVersion, storeVersion],
    enabled: active && visible,
    queryFn: ({ signal }) => {
      assertEcommerceSession(scope);
      return readContentPreview(scope, { expectedVersion: draftVersion, expectedStoreVersion: storeVersion }, signal);
    },
  });
}

export function useBrandImages(scope: StoreScope, cursor?: string) {
  const active = useActiveEcommerce(scope);
  return useQuery({
    ...privateRead,
    queryKey: [...ecommerceKeys.draft(scope), "brand-images", cursor],
    enabled: active,
    placeholderData: keepPreviousData,
    queryFn: ({ signal }) => {
      assertEcommerceSession(scope);
      return listBrandImages(scope, cursor, signal);
    },
  });
}

export function useBrandImage(scope: StoreScope, id: string) {
  const active = useActiveEcommerce(scope);
  return useQuery({
    ...privateRead,
    queryKey: [...ecommerceKeys.draft(scope), "brand-image", id],
    enabled: active,
    gcTime: 0,
    queryFn: ({ signal }) => {
      assertEcommerceSession(scope);
      return readBrandImage(scope, id, signal);
    },
  });
}
