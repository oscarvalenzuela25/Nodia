import { keepPreviousData, useQuery } from "@tanstack/react-query";
import {
  getListingMedia, getListingPublication, getMediaUpload, getPublicationRequest, listListingProductImages, readMediaPreview,
} from "./editorialServices";
import type { ListingScope } from "./editorialServices";
import { assertEcommerceSession, ecommerceKeys, useActiveEcommerce } from "./useServices";

const listing = (scope: ListingScope) => ecommerceKeys.listing(scope, scope.listingId);
export const editorialKeys = {
  media: (scope: ListingScope) => [...listing(scope), "media"] as const,
  upload: (scope: ListingScope, uploadId: string) => [...listing(scope), "upload", uploadId] as const,
  productImages: (scope: ListingScope, cursor?: string) => [...listing(scope), "product-images", cursor] as const,
  preview: (scope: ListingScope, uploadId: string) => [...listing(scope), "preview", uploadId] as const,
  publication: (scope: ListingScope) => [...listing(scope), "publications"] as const,
  publicationRequest: (scope: ListingScope, id: string) => [...listing(scope), "publication-request", id] as const,
};

const editorialQuery = { networkMode: "always", retry: false, refetchOnWindowFocus: true } as const;

export function useListingMedia(scope: ListingScope) {
  const active = useActiveEcommerce(scope);
  return useQuery({
    ...editorialQuery,
    enabled: active,
    queryKey: editorialKeys.media(scope),
    queryFn: ({ signal }) => {
      assertEcommerceSession(scope);
      return getListingMedia(scope, signal);
    },
  });
}

export function useListingProductImages(scope: ListingScope, cursor: string | undefined, readable: boolean) {
  const active = useActiveEcommerce(scope);
  return useQuery({
    ...editorialQuery,
    enabled: active && readable,
    queryKey: editorialKeys.productImages(scope, cursor),
    placeholderData: keepPreviousData,
    queryFn: ({ signal }) => {
      assertEcommerceSession(scope);
      return listListingProductImages(scope, cursor, signal);
    },
  });
}

export function useListingPreview(scope: ListingScope, uploadId: string) {
  const active = useActiveEcommerce(scope);
  return useQuery({
    ...editorialQuery,
    enabled: active,
    queryKey: editorialKeys.preview(scope, uploadId),
    gcTime: 0,
    refetchOnWindowFocus: false,
    queryFn: ({ signal }) => {
      assertEcommerceSession(scope);
      return readMediaPreview(scope, uploadId, signal);
    },
  });
}

export function useMediaUploadStatus(scope: ListingScope, uploadId: string, watching: boolean) {
  const active = useActiveEcommerce(scope);
  return useQuery({
    ...editorialQuery,
    enabled: active && watching && Boolean(uploadId),
    queryKey: editorialKeys.upload(scope, uploadId),
    queryFn: ({ signal }) => {
      assertEcommerceSession(scope);
      return getMediaUpload(scope, uploadId, signal);
    },
    refetchInterval: query => {
      const media = query.state.data;
      // The worker can recover a claimed reservation while it is still pending.
      const preparing = media?.state === "uploaded" || (media?.state === "pending" && media.dimensions);
      return !query.state.error && preparing ? 3000 : false;
    },
  });
}

export function useListingPublication(scope: ListingScope) {
  const active = useActiveEcommerce(scope);
  return useQuery({
    ...editorialQuery,
    enabled: active,
    queryKey: editorialKeys.publication(scope),
    queryFn: ({ signal }) => {
      assertEcommerceSession(scope);
      return getListingPublication(scope, signal);
    },
  });
}

export function usePublicationRequest(scope: ListingScope, id: string, preparing: boolean) {
  const active = useActiveEcommerce(scope);
  return useQuery({
    ...editorialQuery,
    enabled: active && Boolean(id) && preparing,
    queryKey: editorialKeys.publicationRequest(scope, id),
    queryFn: ({ signal }) => {
      assertEcommerceSession(scope);
      return getPublicationRequest(scope, id, signal);
    },
    refetchInterval: query => !query.state.error && query.state.data?.status === "preparing" ? 3000 : false,
  });
}
