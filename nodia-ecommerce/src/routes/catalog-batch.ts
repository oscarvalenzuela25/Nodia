import type { LoaderFunctionArgs } from "react-router";
import { searchCursor } from "../storefront/catalog-contract";
import { privateCacheHeaders, readCatalogBatch } from "../storefront/catalog.server";
import { isReferenceOrigin } from "../storefront/demo.server";
import { storefrontPath, storefrontRoute } from "../storefront/pages";

const headers = { ...privateCacheHeaders, "X-Robots-Tag": "noindex" };

export async function loader({ request }: LoaderFunctionArgs) {
  const url = new URL(request.url);
  if (isReferenceOrigin(url)) return new Response(null, { status: 404, headers });
  if (request.method !== "GET" && request.method !== "HEAD") return new Response(null, { status: 404, headers });

  const [path, extraPath] = url.searchParams.getAll("path");
  const [cursor, extraCursor] = url.searchParams.getAll("cursor");
  if (!path?.startsWith("/") || path.startsWith("//") || path.includes("\\") || path.length > 7600 ||
      extraPath !== undefined || extraCursor !== undefined ||
      [...url.searchParams.keys()].some(name => name !== "path" && name !== "cursor") ||
      (cursor !== undefined && !searchCursor.safeParse(cursor).success)) {
    return new Response(null, { status: 400, headers });
  }
  const route = storefrontRoute(new URL(path, url.origin));
  if (!route || (route.page !== "products" && route.page !== "category" && route.page !== "collection") ||
      route.filters?.invalid !== false || storefrontPath(route) !== path) {
    return new Response(null, { status: 400, headers });
  }
  const result = await readCatalogBatch(request, route, cursor);
  return result.status === 200
    ? Response.json(result.value, { headers })
    : new Response(null, { status: result.status === 308 ? 404 : result.status, headers });
}
