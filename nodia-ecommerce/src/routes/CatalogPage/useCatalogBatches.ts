import { useCallback, useEffect, useRef, useState } from "react";
import { discoveryCursorSchema, type CatalogDiscoveryCursor } from "../../storefront/catalog-contract";
import {
  catalogReturnBatch, invalidateCatalogReturnBatch, rememberCatalogBatch, restoreCatalogListing,
} from "../../storefront/catalog-return";
import { catalogBatchPath } from "../../storefront/pages";

type Args = { first?: CatalogDiscoveryCursor; path: string; storeId: string };
type Batch = { data: CatalogDiscoveryCursor; cursor?: string };
const refreshNotice = "nodia-ecommerce-catalog-restarted";

export function useCatalogBatches({ first, path, storeId }: Args) {
  const [batch, setBatch] = useState<Batch>();
  const [busy, setBusy] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [problem, setProblem] = useState<"unavailable" | "changed">();
  const active = useRef<AbortController | null>(null);
  const retryRequest = useRef<{ cursor?: string; restore?: boolean; verify: boolean }>(undefined);
  const restoreAfterLoad = useRef<boolean | null>(null);
  const firstRevision = first?.catalogRevision;

  const load = useCallback(async (cursor?: string, restore?: boolean, verify = false) => {
    active.current?.abort();
    const controller = new AbortController();
    active.current = controller;
    retryRequest.current = { cursor, restore, verify };
    setBusy(true);
    setVerifying(verify);
    setProblem(undefined);
    const refresh = () => {
      invalidateCatalogReturnBatch(storeId, path);
      try { sessionStorage.setItem(refreshNotice, path); } catch { /* Reload still obtains the current revision. */ }
      window.location.replace(path);
    };
    try {
      const params = new URLSearchParams({ path });
      if (cursor) params.set("cursor", cursor);
      const response = await fetch(catalogBatchPath + "?" + params, {
        signal: controller.signal,
        headers: { Accept: "application/json" },
      });
      if (controller.signal.aborted) return;
      if ([400, 404, 409].includes(response.status)) return refresh();
      if (!response.ok) throw new Error();
      const result = discoveryCursorSchema.safeParse(await response.json());
      if (controller.signal.aborted) return;
      if (!result.success) throw new Error();
      if (result.data.catalogRevision !== firstRevision) return refresh();
      restoreAfterLoad.current = restore ?? null;
      setBatch({ data: result.data, cursor });
      rememberCatalogBatch(storeId, path, cursor ? { cursor, revision: result.data.catalogRevision } : undefined);
      setVerifying(false);
    } catch {
      if (!controller.signal.aborted) setProblem("unavailable");
    } finally {
      if (active.current === controller) {
        active.current = null;
        setBusy(false);
      }
    }
  }, [firstRevision, path, storeId]);

  useEffect(() => {
    let frame = 0;
    function restore(backForward: boolean, persisted = false) {
      const saved = catalogReturnBatch(storeId, path, backForward);
      if (saved && firstRevision) {
        if (saved.revision === firstRevision) return void load(saved.cursor, backForward, persisted);
        invalidateCatalogReturnBatch(storeId, path);
        setProblem("changed");
      } else if (persisted && firstRevision) {
        return void load(undefined, backForward, true);
      }
      restoreCatalogListing(storeId, backForward);
    }
    function scheduleRestore(backForward: boolean, persisted = false) {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        try {
          if (sessionStorage.getItem(refreshNotice) === path) {
            sessionStorage.removeItem(refreshNotice);
            setProblem("changed");
          }
        } catch { /* A browser can disable storage. */ }
        restore(backForward, persisted);
      });
    }
    const [visit] = performance.getEntriesByType("navigation");
    scheduleRestore(Boolean(visit && "type" in visit && visit.type === "back_forward"));
    const onPageShow = (event: PageTransitionEvent) => { if (event.persisted) scheduleRestore(true, true); };
    window.addEventListener("pageshow", onPageShow);
    return () => {
      window.removeEventListener("pageshow", onPageShow);
      cancelAnimationFrame(frame);
      active.current?.abort();
      active.current = null;
    };
  }, [firstRevision, load, path, storeId]);

  useEffect(() => {
    if (!batch) return;
    const backForward = restoreAfterLoad.current;
    restoreAfterLoad.current = null;
    if (backForward !== null) restoreCatalogListing(storeId, backForward);
    else document.getElementById("catalog-results")?.focus();
  }, [batch, storeId]);

  const cursor = batch?.cursor;
  return {
    data: batch?.data ?? first, busy, verifying, problem,
    lastVisit: cursor && firstRevision ? { cursor, revision: firstRevision } : undefined,
    load, retry: () => {
      const request = retryRequest.current;
      if (request) void load(request.cursor, request.restore, request.verify);
    },
  };
}
