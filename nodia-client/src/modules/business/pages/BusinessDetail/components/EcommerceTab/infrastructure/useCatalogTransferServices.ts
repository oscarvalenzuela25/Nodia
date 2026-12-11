import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { isCancel } from "axios";
import { useLayoutEffect, useRef, useState } from "react";
import { sileo } from "sileo";
import { getHttpErrorMessage, notifyHttpError } from "../../../../../../../config/httpFeedback";
import i18n from "../../../../../../../translate";
import type { CatalogGroupState } from "../catalogTransferSchemas";
import type { StoreScope } from "../types";
import { listCatalogImports, readCatalogDownload, readCatalogImport, readCatalogImportGroups } from "./catalogTransferServices";
import type { CatalogDownload } from "./catalogTransferServices";
import { isEcommerceAccessError } from "./services";
import { assertEcommerceSession, ecommerceKeys, ownsEcommerceSession, useActiveEcommerce } from "./useServices";

const transferRoot = (scope: StoreScope) => [...ecommerceKeys.detail(scope), "catalog-transfer"] as const;
export const transferKeys = {
  history: (scope: StoreScope) => [...transferRoot(scope), "history"] as const,
  summary: (scope: StoreScope, id: string) => [...transferRoot(scope), id, "summary"] as const,
  groups: (scope: StoreScope, id: string) => [...transferRoot(scope), id, "groups"] as const,
};
const options = { networkMode: "always", retry: false } as const;

export function useCatalogImportHistory(scope: StoreScope, enabled: boolean) {
  const active = useActiveEcommerce(scope);
  return useQuery({
    ...options, enabled: active && enabled, queryKey: transferKeys.history(scope),
    queryFn: ({ signal }) => {
      assertEcommerceSession(scope);
      return listCatalogImports(scope, signal);
    },
  });
}

export function useCatalogImport(scope: StoreScope, id: string, enabled: boolean) {
  const active = useActiveEcommerce(scope);
  return useQuery({
    ...options, enabled: active && enabled, queryKey: transferKeys.summary(scope, id),
    queryFn: ({ signal }) => {
      assertEcommerceSession(scope);
      return readCatalogImport(scope, id, signal);
    },
    refetchInterval: query => {
      const state = query.state.data?.state;
      return !query.state.error && (state === "validating" || state === "applying") ? 3_000 : false;
    },
  });
}

export function useCatalogImportGroups(
  scope: StoreScope, id: string, filter: CatalogGroupState | undefined, cursor: string | undefined,
  snapshot: string, enabled: boolean,
) {
  const active = useActiveEcommerce(scope);
  return useQuery({
    ...options, enabled: active && enabled, queryKey: [...transferKeys.groups(scope, id), filter, cursor, snapshot] as const,
    gcTime: 60_000, placeholderData: keepPreviousData,
    queryFn: ({ signal }) => {
      assertEcommerceSession(scope);
      return readCatalogImportGroups(scope, id, filter, cursor, signal);
    },
  });
}

function saveCatalogCsv(csv: Blob, filename: string) {
  const url = URL.createObjectURL(csv);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  try {
    document.body.append(link);
    link.click();
  } finally {
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1_000);
  }
}

export function useCatalogDownload(scope: StoreScope) {
  const active = useActiveEcommerce(scope);
  const client = useQueryClient();
  const ongoing = useRef<AbortController | undefined>(undefined);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<unknown>();
  useLayoutEffect(() => () => ongoing.current?.abort(), []);

  const run = async (target: CatalogDownload, filename: string) => {
    if (!active || ongoing.current) return undefined;
    const controller = new AbortController();
    ongoing.current = controller;
    setPending(true);
    setError(undefined);
    try {
      assertEcommerceSession(scope);
      const reply = await readCatalogDownload(scope, target, controller.signal);
      if (controller.signal.aborted || !ownsEcommerceSession(scope)) return undefined;
      saveCatalogCsv(reply.csv, filename);
      sileo.success({ title: i18n.t("business:ecommerce.transfer_download_success") });
      return reply.nextListingId;
    } catch (error) {
      if (controller.signal.aborted || !ownsEcommerceSession(scope) || isCancel(error)) return undefined;
      setError(error);
      if (isEcommerceAccessError(error)) void client.invalidateQueries({ queryKey: ecommerceKeys.detail(scope), exact: true });
      notifyHttpError(error);
      return undefined;
    } finally {
      ongoing.current = undefined;
      if (!controller.signal.aborted) setPending(false);
    }
  };
  return {
    run, pending, disabled: !active || isEcommerceAccessError(error),
    message: error ? getHttpErrorMessage(error) : undefined,
  };
}
