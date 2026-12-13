import { z } from "zod";
import type { MouseEvent } from "react";
import { listingSlug, searchCursor } from "./catalog-contract";
import { storefrontPath, storefrontRoute } from "./pages";

const returnKey = "nodia-ecommerce-catalog-return";
const historyKey = "nodiaEcommerceCatalogEntry";
const batchRecord = z.strictObject({
  cursor: searchCursor,
  revision: z.string().regex(/^(0|[1-9]\d{0,18})$/),
});
const returnRecord = z.strictObject({
  storeId: z.uuid(),
  listingId: z.uuid(),
  slug: listingSlug,
  path: z.string().max(7600),
  scroll: z.number().finite().nonnegative(),
  restore: z.boolean(),
  batch: batchRecord.optional(),
});

type CatalogReturn = z.infer<typeof returnRecord>;
export type CatalogBatchReturn = z.infer<typeof batchRecord>;
const historyRecord = z.strictObject({
  path: returnRecord.shape.path,
  storeId: returnRecord.shape.storeId,
  batch: batchRecord,
});

function asCatalogPath(path: string): string | undefined {
  if (!path.startsWith("/") || path.startsWith("//") || path.includes("\\")) return undefined;
  const route = storefrontRoute(new URL(path, "https://catalog.test"));
  if (!route) return undefined;
  if (route.page === "search") return route.invalid ? undefined : storefrontPath(route);
  if (route.page === "products" || route.page === "category" || route.page === "collection") {
    return route.number === null || route.filters?.invalid ? undefined : storefrontPath(route);
  }
}

export function parseCatalogReturn(stored: string | null) {
  if (!stored || stored.length > 12000) return undefined;
  try {
    const parsed = returnRecord.safeParse(JSON.parse(stored));
    if (parsed.success && asCatalogPath(parsed.data.path) === parsed.data.path) return parsed.data;
  } catch {
    // Older or corrupt session data cannot supply a return URL.
  }
}

export function matchesCatalogReferrer(referrer: string, origin: string, record: Pick<CatalogReturn, "path" | "slug">) {
  try {
    const url = new URL(referrer);
    if (url.origin !== origin) return false;
    const route = storefrontRoute(url);
    return asCatalogPath(url.pathname + url.search) === record.path || (route?.page === "product" && route.slug === record.slug);
  } catch {
    return false;
  }
}

function readReturn() {
  try {
    return parseCatalogReturn(window.sessionStorage.getItem(returnKey));
  } catch {
    return undefined;
  }
}

function writeReturn(record: CatalogReturn) {
  try {
    window.sessionStorage.setItem(returnKey, JSON.stringify(record));
  } catch {
    // Native navigation and browser history remain available without storage.
  }
}

export function listingAnchor(listingId: string) {
  return "listing-" + listingId;
}

export function isPlainLinkClick(event: MouseEvent<HTMLAnchorElement>) {
  return !event.defaultPrevented && event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;
}

export function rememberCatalogListing(
  event: MouseEvent<HTMLAnchorElement>, storeId: string, listing: Pick<CatalogReturn, "listingId" | "slug" | "batch">,
) {
  if (!isPlainLinkClick(event)) return;
  const { pathname, search } = window.location;
  const path = asCatalogPath(pathname + search);
  if (path) writeReturn({ ...listing, storeId, path, scroll: Math.max(0, window.scrollY), restore: false });
}

export function returnToCatalog(event: MouseEvent<HTMLAnchorElement>, storeId: string, slug: string) {
  if (!isPlainLinkClick(event)) return;
  const record = readReturn();
  if (record?.storeId !== storeId || record.slug !== slug) return;
  if (!matchesCatalogReferrer(document.referrer, window.location.origin, record)) return;
  event.preventDefault();
  writeReturn({ ...record, restore: true });
  window.location.assign(record.path);
}

function pendingReturn(storeId: string, backForward: boolean) {
  const record = readReturn();
  if (record?.storeId !== storeId || (!record.restore && !backForward)) return;
  const { pathname, search } = window.location;
  if (asCatalogPath(pathname + search) !== record.path) return;
  return record;
}

export function catalogReturnBatch(storeId: string, path: string, backForward: boolean): CatalogBatchReturn | undefined {
  if (backForward) {
    const parsed = historyRecord.safeParse(window.history.state?.[historyKey]);
    if (parsed.success && parsed.data.path === path && parsed.data.storeId === storeId) return parsed.data.batch;
  }
  return pendingReturn(storeId, backForward)?.batch;
}

export function rememberCatalogBatch(storeId: string, path: string, batch?: CatalogBatchReturn) {
  try {
    window.history.replaceState({ ...window.history.state, [historyKey]: batch && { path, storeId, batch } }, "");
  } catch {
    // The listing return record can still restore a batch when History is unavailable.
  }
}

export function invalidateCatalogReturnBatch(storeId: string, path: string) {
  const record = readReturn();
  if (record?.storeId === storeId && record.path === path && record.batch) writeReturn({ ...record, batch: undefined });
  rememberCatalogBatch(storeId, path);
}

export function restoreCatalogListing(storeId: string, backForward: boolean) {
  const record = pendingReturn(storeId, backForward);
  if (!record) return;
  writeReturn({ ...record, restore: false });
  const link = document.getElementById(listingAnchor(record.listingId));
  if (!link) return;
  if (record.restore) window.scrollTo(0, record.scroll);
  link.focus({ preventScroll: true });
}
