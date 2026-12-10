import { z } from "zod";
import { mainInstance } from "../../../../../../../config/api";
import { apiPath } from "../../../../../../../config/apiPath";
import {
  listingMedia, listingPublication, mediaUpload, productImagesPage, publicationRequest,
} from "../editorialSchemas";
import type { MediaItem, MediaSource, PublicationAction } from "../editorialSchemas";
import type { EcommerceCommand, StoreScope } from "../types";
import { assertReceipt, assertStore, storePath } from "./services";

export type ListingScope = StoreScope & { listingId: string };
type GalleryOrder = Pick<MediaItem, "mediaId" | "altText" | "position">[];

const listingPath = (scope: ListingScope) => storePath(scope) + "/listings/" + encodeURIComponent(scope.listingId);
const uploadPath = (scope: ListingScope, uploadId: string) => listingPath(scope) + "/media-uploads/" + encodeURIComponent(uploadId);
const publicationsPath = (scope: ListingScope) => listingPath(scope) + "/publications";

function assertListing(scope: ListingScope, result: { businessId: string; storeId: string; listingId: string }) {
  assertStore(scope, result);
  if (scope.listingId !== result.listingId) throw new Error("Ecommerce response has another listing");
}

function config(scope: ListingScope, signal?: AbortSignal, params?: object) {
  return {
    params: { ...params, businessId: scope.businessId },
    expectedAuthSessionVersion: scope.sessionVersion,
    signal,
  };
}

async function read<R extends z.ZodType>(scope: ListingScope, path: string, schema: R, signal: AbortSignal, params?: object) {
  const { data } = await mainInstance.get<unknown>(apiPath(path), config(scope, signal, params));
  return schema.parse(data);
}

function assertMediaScope(scope: ListingScope, result: z.infer<typeof listingMedia>) {
  assertListing(scope, result);
  for (const upload of result.uploads) assertListing(scope, upload);
}

function parseUpload(scope: ListingScope, data: unknown, uploadId: string) {
  const result = mediaUpload.parse(data);
  assertListing(scope, result);
  if (result.uploadId !== uploadId) throw new Error("Ecommerce response has another upload");
  return result;
}

export async function getListingMedia(scope: ListingScope, signal: AbortSignal) {
  const result = await read(scope, listingPath(scope) + "/media", listingMedia, signal);
  assertMediaScope(scope, result);
  return result;
}

export function listListingProductImages(scope: ListingScope, cursor: string | undefined, signal: AbortSignal) {
  return read(scope, listingPath(scope) + "/product-images", productImagesPage, signal, { cursor, limit: 20 });
}

export async function getMediaUpload(scope: ListingScope, uploadId: string, signal?: AbortSignal) {
  const { data } = await mainInstance.get<unknown>(apiPath(uploadPath(scope, uploadId)), config(scope, signal));
  return parseUpload(scope, data, uploadId);
}

export async function uploadListingFile(scope: ListingScope, uploadId: string, file: File) {
  const body = new FormData();
  body.set("file", file);
  const { data } = await mainInstance.put<unknown>(apiPath(uploadPath(scope, uploadId) + "/content"), body, config(scope));
  return parseUpload(scope, data, uploadId);
}

export async function readMediaPreview(scope: ListingScope, uploadId: string, signal: AbortSignal) {
  const { data } = await mainInstance.get<Blob>(apiPath(uploadPath(scope, uploadId) + "/preview"), {
    ...config(scope, signal), responseType: "blob",
  });
  if (!(data instanceof Blob) || data.type !== "image/jpeg" || !data.size || data.size > 2 * 1024 * 1024) {
    throw new Error("Invalid Ecommerce image preview");
  }
  return data;
}

export async function getListingPublication(scope: ListingScope, signal: AbortSignal) {
  const result = await read(scope, publicationsPath(scope), listingPublication, signal);
  assertListing(scope, result);
  return result;
}

export async function getPublicationRequest(scope: ListingScope, id: string, signal: AbortSignal) {
  const result = await read(scope, publicationsPath(scope) + "/" + encodeURIComponent(id), publicationRequest, signal);
  assertListing(scope, result);
  if (result.id !== id || result.publicationRequestId !== id) throw new Error("Ecommerce response has another publication request");
  return result;
}

const reservedMedia = mediaUpload.extend({ requestKey: z.uuid() });
const savedMedia = listingMedia.extend({ requestKey: z.uuid() });

export function reserveMediaCommand(scope: ListingScope, expectedVersion: string, source: MediaSource) {
  return {
    method: "POST",
    path: listingPath(scope) + "/media-uploads",
    operation: "reserve_listing_media",
    storeId: scope.storeId,
    body: { businessId: scope.businessId, expectedVersion, source },
    parse: (data, key) => {
      const result = reservedMedia.parse(data);
      assertReceipt(key, result);
      assertListing(scope, result);
      return result;
    },
  } satisfies EcommerceCommand<z.infer<typeof mediaUpload>>;
}

export function saveMediaCommand(scope: ListingScope, expectedVersion: string, items: GalleryOrder) {
  return {
    method: "PUT",
    path: listingPath(scope) + "/media",
    operation: "save_listing_media",
    storeId: scope.storeId,
    body: { businessId: scope.businessId, expectedVersion, items },
    parse: (data, key) => {
      const result = savedMedia.parse(data);
      assertReceipt(key, result);
      assertMediaScope(scope, result);
      return result;
    },
  } satisfies EcommerceCommand<z.infer<typeof listingMedia>>;
}

export function publicationCommand(scope: ListingScope, expectedVersion: string, action: PublicationAction, reason: string) {
  return {
    method: "POST",
    path: publicationsPath(scope),
    operation: action === "publish" ? "publish_listing" : "withdraw_listing",
    storeId: scope.storeId,
    body: { businessId: scope.businessId, expectedVersion, action, ...(reason && { reason }) },
    parse: (data, key) => {
      const result = publicationRequest.parse(data);
      assertReceipt(key, result);
      assertListing(scope, result);
      if (result.id !== result.publicationRequestId) throw new Error("Ecommerce response has another publication request");
      return result;
    },
  } satisfies EcommerceCommand<z.infer<typeof publicationRequest>>;
}
