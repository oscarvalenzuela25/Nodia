import { mainInstance } from "../../../../../../../config/api";
import { apiPath } from "../../../../../../../config/apiPath";
import { brandImages, contentPreview, contentPublicationResult, contentPublications, imageIdFromPath } from "../contentSchemas";
import type { ContentPublicationResult } from "../contentSchemas";
import type { EcommerceCommand, StoreScope } from "../types";
import { assertReceipt, assertStore, storePath } from "./services";

const contentPath = (scope: StoreScope) => storePath(scope) + "/content";
const publicationsPath = (scope: StoreScope) => contentPath(scope) + "/publications";

type PreviewVersion = { expectedVersion: string; expectedStoreVersion: string };
type PublicationVersion = PreviewVersion & { expectedPublicationRevision: string };
export type ContentPublicationIntent = PublicationVersion & (
  | { action: "publish" }
  | { action: "restore"; targetRevisionId: string }
);

export async function readContentPublications(scope: StoreScope, signal: AbortSignal) {
  const { data } = await mainInstance.get<unknown>(apiPath(publicationsPath(scope)), {
    params: { businessId: scope.businessId }, expectedAuthSessionVersion: scope.sessionVersion, signal,
  });
  const result = contentPublications.parse(data);
  assertStore(scope, result);
  return result;
}

export async function readContentPreview(scope: StoreScope, version: PreviewVersion, signal: AbortSignal) {
  const { data } = await mainInstance.get<unknown>(apiPath(contentPath(scope) + "/preview"), {
    params: { businessId: scope.businessId, ...version }, expectedAuthSessionVersion: scope.sessionVersion, signal,
  });
  const result = contentPreview.parse(data);
  assertStore(scope, result);
  if (result.draftVersion !== version.expectedVersion || result.storeVersion !== version.expectedStoreVersion) {
    throw new Error("Ecommerce preview does not match the requested revisions");
  }
  return result;
}

export function publishContentCommand(scope: StoreScope, intent: ContentPublicationIntent): EcommerceCommand<ContentPublicationResult> {
  return {
    method: "POST", path: publicationsPath(scope), storeId: scope.storeId, operation: "publish_store_content",
    body: { businessId: scope.businessId, ...intent },
    parse: (data, key) => {
      const result = contentPublicationResult.parse(data);
      assertStore(scope, result);
      assertReceipt(key, result);
      if (intent.action === "publish" && result.publication.draftVersion !== intent.expectedVersion) {
        throw new Error("Ecommerce publication does not match the requested revision");
      }
      if (intent.action === "restore" && result.publication.restoredFromId !== intent.targetRevisionId) {
        throw new Error("Ecommerce publication does not match the restored revision");
      }
      return result;
    },
  };
}

export async function listBrandImages(scope: StoreScope, cursor: string | undefined, signal: AbortSignal) {
  const { data } = await mainInstance.get<unknown>(apiPath(contentPath(scope) + "/brand-images"), {
    params: { businessId: scope.businessId, limit: 12, cursor }, expectedAuthSessionVersion: scope.sessionVersion, signal,
  });
  const result = brandImages.parse(data);
  if (result.items.some(item => imageIdFromPath(item.path) !== item.id)) {
    throw new Error("Ecommerce brand image does not match the media path");
  }
  return result;
}

export async function readBrandImage(scope: StoreScope, id: string, signal: AbortSignal) {
  const { data } = await mainInstance.get<Blob>(apiPath(contentPath(scope) + "/brand-images/" + id), {
    params: { businessId: scope.businessId }, expectedAuthSessionVersion: scope.sessionVersion, signal, responseType: "blob",
  });
  if (!(data instanceof Blob) || data.type !== "image/jpeg" || !data.size) {
    throw new Error("Invalid Ecommerce brand image");
  }
  return data;
}
