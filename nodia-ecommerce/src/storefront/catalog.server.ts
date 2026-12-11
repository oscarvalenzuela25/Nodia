import { redirectDocument } from "react-router";
import { z } from "zod";
import { readStorefrontJson } from "./bootstrap.server";
import {
  catalogPageSchema, catalogUrlsSchema, categoriesSchema, categorySchema, categorySlug, listingSlug,
  productSchema, searchResultsSchema,
} from "./catalog-contract";
import type { StorefrontSnapshot } from "./contract";
import { catalogPath, productPath, searchParams, visibleStorefrontPages } from "./pages";
import type { StorefrontRoute, StorefrontView } from "./pages";

export const privateCacheHeaders = { "Cache-Control": "private, no-store" };

const upstreamError = z.object({ code: z.string() });
const errors = {
  400: ["INVALID_CATALOG_FILTER", "INVALID_CURSOR"],
  404: ["LISTING_NOT_FOUND", "CATEGORY_NOT_FOUND", "CATALOG_PAGE_NOT_FOUND", "STORE_NOT_FOUND"],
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

async function readListings(request: Request, page: number, category?: string) {
  const params = new URLSearchParams({ page: String(page) });
  if (category) params.set("category", category);
  const catalog = required(await readCatalog(request, "/listings", catalogPageSchema, params));
  if (catalog.page !== page) throw storefrontProblem(503);
  return catalog;
}

async function readCategories(request: Request) {
  return required(await readCatalog(request, "/categories", categoriesSchema, undefined, undefined, 512 * 1024));
}

export async function loadStorefrontView(
  request: Request,
  snapshot: StorefrontSnapshot,
  route: StorefrontRoute,
): Promise<StorefrontView> {
  const { content, host, storeId, revision, displayName, locale, theme } = snapshot;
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
      if (route.number === null) throw storefrontProblem(400);
      const [catalog, navigation] = await Promise.all([
        readListings(request, route.number), readCategories(request),
      ]);
      assertSameRevision(catalog.catalogRevision, navigation.catalogRevision);
      return { ...frame, page: route.page, section: content.products, catalog, categories: navigation.items };
    }
    case "category": {
      if (route.number === null) throw storefrontProblem(400);
      const result = await readCatalog(request, "/categories/" + route.slug, categorySchema, undefined, categorySlug);
      if (result.status === 308 && result.slug !== route.slug) {
        throw storefrontRedirect(host, catalogPath(route.number, result.slug));
      }
      const category = required(result);
      if (category.slug !== route.slug) throw storefrontProblem(503);
      const catalog = await readListings(request, route.number, category.slug);
      assertSameRevision(catalog.catalogRevision, category.catalogRevision);
      return {
        ...frame, page: route.page, section: { title: category.title, text: category.description ?? "" },
        catalog, category, categories: [],
      };
    }
    case "product": {
      if (route.variant === null) throw storefrontProblem(404);
      const result = await readCatalog(request, "/listings/" + route.slug, productSchema, undefined, listingSlug, 512 * 1024);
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

export function readCatalogUrls(request: Request) {
  return readCatalog(request, "/catalog/urls", catalogUrlsSchema, undefined, undefined, 12 * 1024 * 1024).then(required);
}
