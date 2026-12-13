import { redirectDocument } from "react-router";
import { z } from "zod";
import { readStorefrontJson } from "./bootstrap.server";
import {
  catalogPageSchema, catalogUrlsSchema, categoriesSchema, categorySchema, categorySlug, collectionSchema,
  collectionSlug, collectionsSchema, discoveryCursorSchema, discoveryPageSchema, listingSlug, productSchema,
  searchResultsSchema,
} from "./catalog-contract";
import { writeCatalogFilters } from "./catalog-filters";
import type { StorefrontSnapshot } from "./contract";
import { productPath, searchParams, storefrontPath, visibleStorefrontPages } from "./pages";
import type { CatalogListingRoute, CatalogListView, StorefrontRoute, StorefrontView } from "./pages";

export const privateCacheHeaders = { "Cache-Control": "private, no-store" };

const upstreamError = z.object({ code: z.string() });
const errors = {
  400: ["INVALID_CATALOG_FILTER", "INVALID_CURSOR"],
  404: ["LISTING_NOT_FOUND", "CATEGORY_NOT_FOUND", "COLLECTION_NOT_FOUND", "CATALOG_PAGE_NOT_FOUND", "STORE_NOT_FOUND"],
  409: ["CATALOG_CHANGED"],
};

type CatalogFailure = 400 | 404 | 409 | 503;
type CatalogResult<T> =
  | { status: 200; value: T }
  | { status: 308; slug: string }
  | { status: CatalogFailure };

async function readCatalog<T>(
  request: Request,
  path: string,
  schema: z.ZodType<T>,
  params?: URLSearchParams,
  redirectSlug?: z.ZodType<string>,
  maxBytes?: number,
): Promise<CatalogResult<T>> {
  const response = await readStorefrontJson(request, path, params, maxBytes);
  if (response?.status === 200) {
    const parsed = schema.safeParse(response.data);
    return parsed.success ? { status: 200, value: parsed.data } : { status: 503 };
  }
  if (response?.status === 308 && redirectSlug) {
    const parsed = z.strictObject({ redirectSlug }).safeParse(response.data);
    if (parsed.success) return { status: 308, slug: parsed.data.redirectSlug };
  }
  if (response?.status === 400 || response?.status === 404 || response?.status === 409) {
    const parsed = upstreamError.safeParse(response.data);
    if (parsed.success && errors[response.status].includes(parsed.data.code)) return { status: response.status };
  }
  return { status: 503 };
}

export function storefrontProblem(status: CatalogFailure) {
  return new Response(null, { status, headers: privateCacheHeaders });
}

export function storefrontRedirect(host: string, path: string) {
  return redirectDocument("https://" + host + path, { status: 308, headers: privateCacheHeaders });
}

function required<T>(result: CatalogResult<T>): T {
  if (result.status !== 200) throw storefrontProblem(result.status === 308 ? 503 : result.status);
  return result.value;
}

function assertSameRevision(first: string, second: string) {
  if (first !== second) throw storefrontProblem(503);
}

const discoveryBytes = 3 * 1024 * 1024;

function listingScope(route: CatalogListingRoute) {
  const params = new URLSearchParams();
  if (route.page !== "products") params.set(route.page, route.slug);
  return params;
}

async function readListings(request: Request, route: CatalogListingRoute, page: number, discovery: boolean) {
  const params = listingScope(route);
  params.set("page", String(page));
  if (discovery) params.set("discovery", "1");
  const catalog = required(discovery
    ? await readCatalog(request, "/listings", discoveryPageSchema, params, undefined, discoveryBytes)
    : await readCatalog(request, "/listings", catalogPageSchema, params));
  if (catalog.page !== page) throw storefrontProblem(503);
  return catalog;
}

export async function readCatalogBatch(request: Request, route: CatalogListingRoute, cursor?: string) {
  const params = writeCatalogFilters(listingScope(route), route.filters?.values ?? []);
  params.set("discovery", "1");
  if (cursor) params.set("cursor", cursor);
  return readCatalog(request, "/listings", discoveryCursorSchema, params, undefined, discoveryBytes);
}

async function readListingView(request: Request, route: CatalogListingRoute, discovery: boolean): Promise<
  Pick<CatalogListView, "catalog" | "filters" | "filterProblem">
> {
  if (route.number === null) throw storefrontProblem(400);
  if (!route.filters) return { catalog: await readListings(request, route, route.number, discovery) };
  const filters = route.filters.values;
  if (discovery && filters.length && !route.filters.invalid) {
    const result = await readCatalogBatch(request, route);
    if (result.status === 200) return { catalog: result.value, filters };
    if (result.status === 503) return { filters, filterProblem: "unavailable" };
    if (result.status !== 400) return { catalog: required(result), filters };
  }
  // Show the context's options for correcting a stale URL, with no fallback results.
  const base = await readListings(request, route, 1, discovery);
  return { catalog: { ...base, items: [] }, filters, filterProblem: "invalid" };
}

async function readCategories(request: Request) {
  return required(await readCatalog(request, "/categories", categoriesSchema, undefined, undefined, 512 * 1024));
}

async function readCollections(request: Request, discovery: boolean) {
  return discovery
    ? required(await readCatalog(request, "/collections", collectionsSchema, undefined, undefined, 512 * 1024))
    : undefined;
}

export async function loadStorefrontView(
  request: Request,
  snapshot: StorefrontSnapshot,
  route: StorefrontRoute,
): Promise<StorefrontView> {
  const { content, host, storeId, revision, displayName, locale, theme } = snapshot;
  const discovery = snapshot.catalogDiscovery === true;
  const frame = { host, storeId, revision, displayName, locale, theme, pages: visibleStorefrontPages(content) };
  switch (route.page) {
    case "home": {
      const { items: categories } = await readCategories(request);
      return { ...frame, page: route.page, section: content.home, categories };
    }
    case "about": {
      if (!content.about) throw storefrontProblem(404);
      return { ...frame, page: route.page, section: content.about };
    }
    case "contact": {
      if (!content.contact) throw storefrontProblem(404);
      return { ...frame, page: route.page, section: content.contact };
    }
    case "faq": {
      if (!content.faq) throw storefrontProblem(404);
      return { ...frame, page: route.page, section: content.faq };
    }
    case "products": {
      const [listing, categories, collections] = await Promise.all([
        readListingView(request, route, discovery), readCategories(request), readCollections(request, discovery),
      ]);
      if (listing.catalog) assertSameRevision(listing.catalog.catalogRevision, categories.catalogRevision);
      if (collections) assertSameRevision(categories.catalogRevision, collections.catalogRevision);
      return { ...frame, page: route.page, section: content.products, ...listing,
        categories: categories.items, collections: collections?.items };
    }
    case "category": {
      if (route.number === null) throw storefrontProblem(400);
      const result = await readCatalog(request, "/categories/" + route.slug, categorySchema, undefined, categorySlug);
      if (result.status === 308 && result.slug !== route.slug) {
        throw storefrontRedirect(host, storefrontPath({ ...route, slug: result.slug }));
      }
      const category = required(result);
      if (category.slug !== route.slug) throw storefrontProblem(503);
      const listing = await readListingView(request, route, discovery);
      if (listing.catalog) assertSameRevision(listing.catalog.catalogRevision, category.catalogRevision);
      return {
        ...frame, page: route.page, section: { title: category.title, text: category.description ?? "" },
        ...listing, category, categories: [],
      };
    }
    case "collection": {
      if (!discovery) throw storefrontProblem(404);
      if (route.number === null) throw storefrontProblem(400);
      const result = await readCatalog(request, "/collections/" + route.slug, collectionSchema, undefined, collectionSlug);
      if (result.status === 308 && result.slug !== route.slug) {
        throw storefrontRedirect(host, storefrontPath({ ...route, slug: result.slug }));
      }
      const collection = required(result);
      if (collection.slug !== route.slug) throw storefrontProblem(503);
      const listing = await readListingView(request, route, discovery);
      if (listing.catalog) assertSameRevision(listing.catalog.catalogRevision, collection.catalogRevision);
      return {
        ...frame, page: route.page, section: { title: collection.title, text: collection.description ?? "" },
        ...listing, collection, categories: [],
      };
    }
    case "product": {
      if (route.variant === null) throw storefrontProblem(404);
      const params = discovery ? new URLSearchParams({ discovery: "1" }) : undefined;
      const result = await readCatalog(request, "/listings/" + route.slug, productSchema, params, listingSlug, 512 * 1024);
      if (result.status === 308 && result.slug !== route.slug) {
        throw storefrontRedirect(host, productPath(result.slug, route.variant));
      }
      const product = required(result);
      if (product.slug !== route.slug) throw storefrontProblem(503);
      const selected = route.variant
        ? product.variants.find(variant => variant.variantId === route.variant)
        : product.variants[0];
      if (!selected) throw storefrontProblem(404);
      return { ...frame, page: route.page, product, selectedVariant: selected.variantId };
    }
    case "search": {
      const view = { ...frame, page: route.page, filters: route.filters };
      if (route.invalid) return { ...view, problem: "invalid" };
      if (!route.filters.query && !route.filters.category) return view;
      const params = searchParams(route.filters, route.filters.cursor);
      const result = await readCatalog(request, "/listings", searchResultsSchema, params);
      if (result.status === 400) return { ...view, problem: "invalid" };
      if (result.status === 409) return { ...view, problem: "expired" };
      return { ...view, results: required(result) };
    }
  }
}

export function readCatalogUrls(request: Request, discovery = false) {
  const params = discovery ? new URLSearchParams({ discovery: "1" }) : undefined;
  return readCatalog(request, "/catalog/urls", catalogUrlsSchema, params, undefined, 12 * 1024 * 1024).then(required);
}
