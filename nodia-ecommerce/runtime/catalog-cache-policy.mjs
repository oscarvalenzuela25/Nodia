import axios from "axios";
import { z } from "zod";

export const privateCache = "private, no-store";

const cachePath = "/api/v1/ecommerce/storefront/catalog/cache";
const dnsLabel = "[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?";
const dnsHost = new RegExp("^(?=.{1,253}$)(?:" + dnsLabel + "\\.)+[a-z](?:[a-z0-9-]{0,61}[a-z0-9])?$");
const revision = z.string().regex(/^(0|[1-9][0-9]{0,18})$/);
const slug = z.string().max(120).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
const changeSchema = z.strictObject({
  revision,
  kind: z.string().min(1).max(64),
  slug: slug.nullable().optional(),
  previousSlug: slug.nullable().optional(),
  listingSlugs: z.array(slug).max(250).optional(),
});

export const scopeSchema = z.strictObject({
  host: z.string().regex(dnsHost),
  storeId: z.uuid(),
  locale: z.string().regex(/^[a-z0-9-]{2,16}$/i),
  currency: z.string().regex(/^[A-Z]{3}$/),
  catalogRevision: revision,
  contentRevision: revision,
  storeVersion: revision,
});

const epochSchema = scopeSchema.extend({ changes: z.array(changeSchema).max(250).nullable() });
const aliasSchema = z.strictObject({ canonicalHost: z.string().regex(dnsHost) });
const pageParameter = /^\?page=(?:[2-9]|[1-9][0-9]{1,9})$/;
const variantParameter = /^\?variante=[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
const itemPath = /^\/(productos|categorias|colecciones|paginas)\/([a-z0-9]+(?:-[a-z0-9]+)*)$/;

export function cacheHost(hostname) {
  const host = hostname.toLowerCase().replace(/\.$/, "");
  return dnsHost.test(host) ? host : null;
}

export function preparedDocument(target) {
  if (target.length > 256) return null;
  if (target === "/") return { kind: "home" };
  if (target === "/sitemap.xml") return { kind: "sitemap" };
  if (target === "/robots.txt") return { kind: "robots" };
  const question = target.indexOf("?");
  const path = question < 0 ? target : target.slice(0, question);
  const query = question < 0 ? "" : target.slice(question);
  if (path === "/productos" && (!query || pageParameter.test(query))) return { kind: "catalog" };
  const item = itemPath.exec(path);
  if (!item || !slug.safeParse(item[2]).success) return null;
  if (item[1] === "productos" && (!query || variantParameter.test(query))) return { kind: "listing", slug: item[2] };
  if (item[1] === "categorias" && (!query || pageParameter.test(query))) return { kind: "category", slug: item[2] };
  if (item[1] === "colecciones" && (!query || pageParameter.test(query))) return { kind: "collection", slug: item[2] };
  return item[1] === "paginas" && !query ? { kind: "page", slug: item[2] } : null;
}

function samePresentation(a, b) {
  return a.host === b.host && a.storeId === b.storeId && a.locale === b.locale && a.currency === b.currency
    && a.contentRevision === b.contentRevision && a.storeVersion === b.storeVersion;
}

export function sameEpoch(a, b) {
  return samePresentation(a, b) && a.catalogRevision === b.catalogRevision;
}

function completeDelta(previous, current, changes) {
  if (!changes?.length || !samePresentation(previous, current)) return false;
  let covered = BigInt(previous.catalogRevision);
  for (const change of changes) {
    const next = BigInt(change.revision);
    if (next < covered || next > covered + 1n) return false;
    covered = next;
  }
  return covered === BigInt(current.catalogRevision);
}

function invalidates(route, change) {
  const catalogSurface = ["catalog", "category", "collection", "sitemap"].includes(route.kind);
  switch (change.kind) {
    case "listing.published":
    case "listing.withdrawn":
    case "catalog.listing_published":
    case "catalog.listing_withdrawn": {
      const slugs = [change.previousSlug, change.slug].filter(Boolean);
      return !slugs.length || catalogSurface || (route.kind === "listing" && slugs.includes(route.slug));
    }
    case "catalog.product_visibility_or_price_changed":
      return !change.listingSlugs?.length || catalogSurface
        || (route.kind === "listing" && change.listingSlugs.includes(route.slug));
    case "catalog.category_changed":
      return route.kind === "home" || catalogSurface;
    case "catalog.category_members_changed":
      return catalogSurface;
    case "catalog.collection_changed": {
      const slugs = [change.previousSlug, change.slug].filter(Boolean);
      return !slugs.length || route.kind === "catalog" || route.kind === "sitemap" ||
        (route.kind === "collection" && slugs.includes(route.slug));
    }
    default:
      return true;
  }
}

export function catalogInvalidation(previous, current, changes) {
  if (!completeDelta(previous, current, changes)) return () => true;
  return (target) => {
    const route = preparedDocument(target);
    return !route || changes.some((event) => invalidates(route, event));
  };
}

export function controlledResponse(status, location) {
  const headers = new Headers({ "Cache-Control": privateCache, "X-Robots-Tag": "noindex" });
  if (location) headers.set("Location", location);
  if (status === 503) headers.set("Retry-After", "5");
  return new Response(null, { status, headers });
}

export function createCatalogCacheClient(origin, token) {
  let validOrigin = /^https?:\/\/[^\s/?#]+\/?$/.test(origin ?? "");
  if (validOrigin) {
    try {
      const parsed = new URL(origin);
      validOrigin = !parsed.username && !parsed.password && parsed.pathname === "/";
    } catch {
      validOrigin = false;
    }
  }
  if (!validOrigin || !/^[0-9a-f]{64}$/i.test(token ?? "")) {
    throw new Error("The catalog cache requires its private Nodia Server origin and renderer credential.");
  }
  const api = axios.create({
    baseURL: origin,
    maxRedirects: 0,
    proxy: false,
    maxContentLength: 128 * 1024,
    timeout: 4000,
    responseType: "json",
    transitional: { silentJSONParsing: false },
    validateStatus: () => true,
  });
  const headers = (host) => ({ "X-Nodia-Storefront-Host": host, "X-Nodia-Storefront-Key": token });

  return {
    async read(host, since) {
      try {
        const response = await api.get(cachePath, {
          headers: headers(host),
          params: since === undefined ? undefined : { since },
          signal: AbortSignal.timeout(4000),
        });
        if (response.status === 404 && response.data?.code === "STORE_NOT_FOUND") return { status: 404 };
        if (response.status === 308) {
          const alias = aliasSchema.safeParse(response.data);
          if (alias.success && alias.data.canonicalHost !== host) return { status: 308, ...alias.data };
        }
        if (response.status === 200) {
          const observed = epochSchema.safeParse(response.data);
          if (observed.success && observed.data.host === host) {
            const { changes, ...scope } = observed.data;
            return { status: 200, scope, changes };
          }
        }
      } catch {
        // An unavailable revision never authorizes delivery from a previous manifest.
      }
      return { status: 503 };
    },
    async acknowledge(host, revision) {
      try {
        const response = await api.post(cachePath, { revision }, {
          headers: headers(host),
          signal: AbortSignal.timeout(4000),
        });
        return response.status === 204;
      } catch {
        return false;
      }
    },
  };
}
