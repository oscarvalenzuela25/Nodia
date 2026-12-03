import { isAxiosError } from "axios";
import {
  observeDetailImage,
  productGalleryLimit,
  reserveDetailImage,
  uploadDetailImage,
} from "./services";

export type DetailImageEntry = { id: string } | { localId: string; file: File };

type UploadAttempt = {
  file: File;
  version: number;
  requestKey: string;
  id?: string;
};

export type DetailUploadAttempts = Map<string, UploadAttempt>;

export class DetailImageNotReady extends Error {}

export function definitiveDetailFailure(error: unknown) {
  const status = isAxiosError(error) ? error.response?.status : undefined;
  return status !== undefined && status >= 400 && status < 500 && ![408, 425, 429].includes(status);
}

export async function stageDetailGallery(
  businessId: string,
  productId: string,
  version: number,
  entries: readonly DetailImageEntry[],
  attempts: DetailUploadAttempts,
  ensureCurrent: () => void,
) {
  const ids = entries.map((entry) => "id" in entry ? entry.id : entry.localId);
  if (ids.length > productGalleryLimit || new Set(ids).size !== ids.length) {
    throw new Error("Invalid draft gallery");
  }
  const known = new Set(ids);
  for (const id of attempts.keys()) {
    if (!known.has(id)) attempts.delete(id);
  }

  const stage = async (entry: DetailImageEntry) => {
    ensureCurrent();
    if ("id" in entry) return entry.id;
    let attempt = attempts.get(entry.localId);
    if (attempt?.file !== entry.file || attempt.version !== version) {
      attempt = { file: entry.file, version, requestKey: crypto.randomUUID() };
      attempts.set(entry.localId, attempt);
    }
    const active = attempt;
    const observe = (id: string) => observeDetailImage(businessId, productId, id);
    const reserve = () => reserveDetailImage(businessId, productId, active.requestKey, version);
    let status = active.id ? await observe(active.id) : await reserve();
    ensureCurrent();
    if (["failed", "pending_delete", "deleted"].includes(status.status)) {
      active.requestKey = crypto.randomUUID();
      active.id = undefined;
      status = await reserve();
      ensureCurrent();
    }
    active.id = status.id;
    if (status.status === "pending") {
      try {
        status = await uploadDetailImage(businessId, productId, status.id, entry.file);
      } catch (error) {
        if (definitiveDetailFailure(error)) throw error;
        // Recover the observed object when the PUT response was lost.
        ensureCurrent();
        status = await observe(status.id);
      }
      ensureCurrent();
    }
    if (status.status !== "ready") throw new DetailImageNotReady();
    return status.id;
  };

  const ready: string[] = [];
  for (let offset = 0; offset < entries.length; offset += 2) {
    const batch = await Promise.allSettled(entries.slice(offset, offset + 2).map(stage));
    for (const result of batch) {
      if (result.status === "rejected") throw result.reason;
      ready.push(result.value);
    }
  }
  return ready;
}
