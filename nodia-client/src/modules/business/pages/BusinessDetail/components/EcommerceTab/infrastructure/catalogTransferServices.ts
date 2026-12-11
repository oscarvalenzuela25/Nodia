import { isAxiosError } from "axios";
import { z } from "zod";
import { mainInstance } from "../../../../../../../config/api";
import { apiPath } from "../../../../../../../config/apiPath";
import {
  catalogTransferGroupsPage, catalogTransferHistory, catalogTransferSummary, confirmCatalogImportReply,
  maxCatalogFileBytes, prepareCatalogImportReply,
} from "../catalogTransferSchemas";
import type { CatalogTransferUpload, CatalogGroupState, CatalogTransferSummary } from "../catalogTransferSchemas";
import type { EcommerceCommand, StoreScope } from "../types";
import { storePath } from "./services";

const importPath = (scope: StoreScope, id?: string) => storePath(scope) + "/imports" + (id ? "/" + id : "");

const queryOptions = (scope: StoreScope, signal: AbortSignal) => ({
  params: { businessId: scope.businessId },
  expectedAuthSessionVersion: scope.sessionVersion,
  signal,
});

export async function listCatalogImports(scope: StoreScope, signal: AbortSignal) {
  const { data } = await mainInstance.get<unknown>(apiPath(importPath(scope)), queryOptions(scope, signal));
  return catalogTransferHistory.parse(data).items;
}

export async function readCatalogImport(scope: StoreScope, id: string, signal: AbortSignal) {
  const { data } = await mainInstance.get<unknown>(apiPath(importPath(scope, id)), queryOptions(scope, signal));
  const summary = catalogTransferSummary.parse(data);
  if (summary.id !== id) throw new Error("Catalog import response does not match the requested import");
  return summary;
}

export async function readCatalogImportGroups(
  scope: StoreScope, id: string, filter: CatalogGroupState | undefined, cursor: string | undefined, signal: AbortSignal,
) {
  const options = queryOptions(scope, signal);
  const { data } = await mainInstance.get<unknown>(apiPath(importPath(scope, id) + "/groups"), {
    ...options, params: { ...options.params, state: filter, cursor, limit: 10 },
  });
  return catalogTransferGroupsPage.parse(data);
}

export function prepareCatalogImportCommand(scope: StoreScope, { format, sourceAccountKey, file }: CatalogTransferUpload) {
  const body = new FormData();
  body.append("businessId", scope.businessId);
  body.append("format", format);
  if (sourceAccountKey) body.append("sourceAccountKey", sourceAccountKey);
  body.append("file", file);
  return {
    method: "POST", path: importPath(scope), operation: "prepare_catalog_import", storeId: scope.storeId,
    // The reservation receipt precedes observation of the file. Replay the same upload to recover it.
    recoverByReplay: true, body, parse: data => prepareCatalogImportReply.parse(data),
  } satisfies EcommerceCommand<z.infer<typeof prepareCatalogImportReply>>;
}

export function confirmCatalogImportCommand(
  scope: StoreScope, summary: Pick<CatalogTransferSummary, "id" | "reviewVersion">,
  digest: string, selectedGroupKeys: readonly string[],
) {
  return {
    method: "POST", path: importPath(scope, summary.id) + "/confirm",
    operation: "confirm_catalog_import", storeId: scope.storeId,
    body: { businessId: scope.businessId, expectedVersion: summary.reviewVersion, reviewDigest: digest, selectedGroupKeys },
    parse: data => {
      const reply = confirmCatalogImportReply.parse(data);
      if (reply.id !== summary.id) throw new Error("Catalog import receipt does not match the requested import");
      return reply;
    },
  } satisfies EcommerceCommand<z.infer<typeof confirmCatalogImportReply>>;
}

export type CatalogDownload = { kind: "catalog"; afterListingId?: string } | { kind: "products"; importId: string };

const csvError = z.object({ message: z.union([z.string(), z.array(z.string())]).optional(), code: z.string().optional() });

export async function readCatalogDownload(scope: StoreScope, download: CatalogDownload, signal: AbortSignal) {
  const route = download.kind === "catalog" ? storePath(scope) + "/catalog-exports"
    : importPath(scope, download.importId) + "/products-csv";
  const options = queryOptions(scope, signal);
  try {
    const { data, headers } = await mainInstance.get<Blob>(apiPath(route), {
      ...options, responseType: "blob", headers: { Accept: "text/csv" },
      params: download.kind === "catalog"
        ? { ...options.params, format: "nodia_catalog_v1", afterListingId: download.afterListingId }
        : options.params,
    });
    if (!(data instanceof Blob) || data.size < 1 || data.size > maxCatalogFileBytes
        || !/^text\/csv(?:\s*;|$)/i.test(String(headers["content-type"] ?? data.type))) {
      throw new Error("Catalog export was not a supported CSV response");
    }
    const next = headers["x-nodia-next-listing"] as unknown;
    const nextListingId = next == null || next === "" ? null : z.uuid().parse(next);
    if (download.kind === "catalog" && nextListingId && download.afterListingId === nextListingId) {
      throw new Error("Catalog export cursor did not advance");
    }
    return { csv: data, nextListingId };
  } catch (error) {
    if (isAxiosError(error) && error.response?.data instanceof Blob
        && error.response.data.size <= 32_768 && /json/i.test(error.response.data.type)) {
      const parsed: unknown = await error.response.data.text().then(text => JSON.parse(text)).catch(() => undefined);
      const feedback = csvError.safeParse(parsed);
      if (feedback.success) error.response.data = feedback.data;
    }
    throw error;
  }
}
