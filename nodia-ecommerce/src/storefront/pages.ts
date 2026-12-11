import type { StorefrontSnapshot } from "./contract";
import { categorySlug, listingSlug, searchCursor, searchSort, variantId } from "./catalog-contract";
import type {
  CatalogCategory, CatalogPageData, CatalogProduct, CatalogSearchData, CatalogSort,
} from "./catalog-contract";

export const storefrontPaths = {
  home: "/",
  products: "/productos",
  about: "/paginas/nosotros",
  contact: "/paginas/contacto",
  faq: "/paginas/preguntas-frecuentes",
} as const;

export type StorefrontPageKey = keyof typeof storefrontPaths;
type OptionalPage = "about" | "contact" | "faq";
const optionalPages: OptionalPage[] = ["about", "contact", "faq"];
export const storefrontSearchPath = "/buscar";

export function visibleStorefrontPages(content: StorefrontSnapshot["content"]): StorefrontPageKey[] {
  return ["home", "products", ...optionalPages.filter(page => content[page] != null)];
}

export function storefrontPage(pathname: string): StorefrontPageKey | undefined {
  const path = pathname.replace(/\/$/, "") || "/";
  return (Object.keys(storefrontPaths) as StorefrontPageKey[]).find(
    (page) => storefrontPaths[page] === path,
  );
}

export interface SearchFilters {
  query: string;
  category?: string;
  sort?: CatalogSort;
  cursor?: string;
}

export type StorefrontRoute =
  | { page: "home" | OptionalPage }
  | { page: "products"; number: number | null }
  | { page: "category"; slug: string; number: number | null }
  | { page: "product"; slug: string; variant: string | null | undefined }
  | { page: "search"; filters: SearchFilters; invalid: boolean };

function numberFrom(params: URLSearchParams): number | null {
  const [page, duplicate] = params.getAll("page");
  if (page === undefined) return 1;
  if (duplicate !== undefined || !/^[1-9]\d{0,15}$/.test(page)) return null;
  const number = Number(page);
  return Number.isSafeInteger(number) ? number : null;
}

function searchRoute(params: URLSearchParams): Extract<StorefrontRoute, { page: "search" }> {
  const query = (params.get("q") ?? "").trim().replace(/\s+/g, " ");
  const characters = [...query];
  const category = categorySlug.safeParse(params.get("category"));
  const rawSort = params.get("sort");
  const sort = searchSort.safeParse(rawSort);
  const cursor = searchCursor.safeParse(params.get("cursor"));
  const invalid = (characters.length > 0 && characters.length < 2) || characters.length > 120
    || (params.has("category") && !category.success)
    || (Boolean(rawSort) && !sort.success)
    || (params.has("cursor") && !cursor.success)
    || (sort.data === "relevance" && !query)
    || (params.has("cursor") && !query && !category.data)
    || ["q", "category", "sort", "cursor"].some(key => params.getAll(key).length > 1);

  return {
    page: "search",
    filters: { query: characters.slice(0, 120).join(""), category: category.data, sort: sort.data, cursor: cursor.data },
    invalid,
  };
}

export function storefrontRoute(url: URL): StorefrontRoute | undefined {
  const page = storefrontPage(url.pathname);
  if (page === "products") return { page, number: numberFrom(url.searchParams) };
  if (page) return { page };
  const pathname = url.pathname.replace(/\/$/, "");
  if (pathname === storefrontSearchPath) return searchRoute(url.searchParams);

  const product = /^\/productos\/([^/]+)$/.exec(pathname);
  const listing = product && listingSlug.safeParse(product[1]);
  if (listing?.success) {
    const [requested, duplicate] = url.searchParams.getAll("variante");
    const variant = requested === undefined
      ? undefined
      : duplicate === undefined ? variantId.safeParse(requested).data?.toLowerCase() ?? null : null;
    return { page: "product", slug: listing.data, variant };
  }
  const [prefix, slug] = pathname.slice(1).split("/");
  if (prefix === "categorias" && pathname === "/categorias/" + slug && categorySlug.safeParse(slug).success) {
    return { page: "category", slug, number: numberFrom(url.searchParams) };
  }
}

export function productPath(slug: string, variant?: string) {
  return storefrontPaths.products + "/" + slug + (variant ? "?variante=" + variant : "");
}

export function catalogPath(page: number, category?: string) {
  const path = category ? "/categorias/" + category : storefrontPaths.products;
  return page > 1 ? path + "?page=" + page : path;
}

export function searchParams(filters: SearchFilters, cursor?: string) {
  const params = new URLSearchParams();
  if (filters.query) params.set("q", filters.query);
  if (filters.category) params.set("category", filters.category);
  if (filters.sort) params.set("sort", filters.sort);
  if (cursor) params.set("cursor", cursor);
  return params;
}

export function searchPath(filters: SearchFilters, cursor?: string) {
  const params = searchParams(filters, cursor).toString();
  return params ? storefrontSearchPath + "?" + params : storefrontSearchPath;
}

export function storefrontPath(route: StorefrontRoute) {
  switch (route.page) {
    case "products": return catalogPath(route.number ?? 1);
    case "category": return catalogPath(route.number ?? 1, route.slug);
    case "product": return productPath(route.slug, route.variant ?? undefined);
    case "search": return searchPath(route.filters, route.filters.cursor);
    default: return storefrontPaths[route.page];
  }
}

export interface StorefrontFrame {
  host: string;
  storeId: string;
  revision: string;
  displayName: string;
  locale: string;
  theme: StorefrontSnapshot["theme"];
  pages: StorefrontPageKey[];
}

type Section = StorefrontSnapshot["content"]["home"];

export type StorefrontView = StorefrontFrame & (
  | { page: "home"; section: Section; categories: CatalogCategory[] }
  | { page: "about"; section: NonNullable<StorefrontSnapshot["content"]["about"]> }
  | { page: "contact"; section: NonNullable<StorefrontSnapshot["content"]["contact"]> }
  | { page: "faq"; section: NonNullable<StorefrontSnapshot["content"]["faq"]> }
  | { page: "products" | "category"; section: Section; category?: CatalogCategory; categories: CatalogCategory[]; catalog: CatalogPageData }
  | { page: "product"; product: CatalogProduct; selectedVariant: string }
  | { page: "search"; filters: SearchFilters; results?: CatalogSearchData; problem?: "invalid" | "expired" }
);
