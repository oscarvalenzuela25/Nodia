import { sameEpoch } from "./catalog-cache-policy.mjs";
import { pagesProjectHost } from "./pages-hosts.mjs";

export const stableFunctionRoutes = ["/buscar", "/productos", "/productos/*", "/categorias/*", "/colecciones/*", "/catalogo/lote"];
const catalogPath = /^\/(?:productos|categorias|colecciones)\/[a-z0-9]+(?:-[a-z0-9]+)*$/;
const reservedPath = /^\/(?:(?:carrito|checkout)(?:[./]|$)|__ecommerce-withdrawn\/|_worker\.js(?:\/|$)|_routes\.json(?:\/|$))/;
const queryParameter = new Map([["productos", "variante"], ["categorias", "page"], ["colecciones", "page"]]);

function statusResponse(status, headers = {}) {
  return new Response(null, {
    status,
    headers: { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex", ...headers },
  });
}

const unavailable = () => statusResponse(503, { "Retry-After": "5" });

function queryDocument(path, url, staticPaths) {
  if (path === "/buscar" || path === "/catalogo/lote") return true;
  if (path.startsWith("/colecciones/") && !staticPaths.has(path)) return true;
  if ((path === "/productos" || /^\/(?:categorias|colecciones)\//.test(path)) &&
      [...url.searchParams.keys()].some(key => key.startsWith("f."))) return true;
  const parameter = path === "/productos" ? "page" : queryParameter.get(path.split("/", 2)[1]);
  return parameter !== undefined && url.searchParams.has(parameter);
}

async function respond(response, request, { noindex = false, dynamic = false } = {}) {
  let body = response.body;
  if (request.method === "HEAD") {
    await body?.cancel();
    body = null;
  }
  const headers = new Headers(response.headers);
  headers.delete("Set-Cookie");
  if (noindex && !/\bnoindex\b/i.test(headers.get("X-Robots-Tag") ?? "")) headers.set("X-Robots-Tag", "noindex");
  if (dynamic) headers.set("Cache-Control", "private, no-store");
  headers.set("X-Content-Type-Options", "nosniff");
  return new Response(body, { status: response.status, headers });
}

export function createStablePagesWorker({ scope, routes, withdrawnRoutes, createObserver, render, preview = false }) {
  const publicPaths = new Set(routes);
  const withdrawn = new Set(withdrawnRoutes);
  const canonical = "https://" + scope.host;
  const immutableHost = /^[a-f0-9]{8}$/;

  return {
    async fetch(request, env) {
      const target = new URL(request.url);
      const hostname = target.hostname;
      const canonicalHost = hostname === scope.host;
      const hashHost = hostname.endsWith("." + pagesProjectHost)
        && immutableHost.test(hostname.slice(0, -pagesProjectHost.length - 1));
      const allowedHost = hashHost || (!preview && (canonicalHost || hostname === pagesProjectHost));
      if (!allowedHost || target.protocol !== "https:" || target.port) {
        return statusResponse(404);
      }
      if (reservedPath.test(target.pathname)) return statusResponse(404);
      if (request.method !== "GET" && request.method !== "HEAD") {
        return statusResponse(405, { Allow: "GET, HEAD" });
      }

      const path = target.pathname.replace(/\/$/, "") || "/";
      const document = path.replace(/\.html$/, "");
      if (withdrawn.has(document)) return statusResponse(404);
      const isCatalog = document === "/productos" || catalogPath.test(document);
      const isSearch = document === "/buscar";
      if (isCatalog && !document.startsWith("/colecciones/") && !publicPaths.has(document)) return statusResponse(404);
      const catalogArea = /^\/(?:productos|categorias|colecciones|buscar)(?:\/|\.|$)/.test(path);
      if (catalogArea && !isCatalog && !isSearch) return statusResponse(404);

      try {
        if (!queryDocument(document, target, publicPaths)) {
          const response = await env.ASSETS.fetch(new Request(target, { method: request.method, signal: request.signal }));
          return await respond(response, request, { noindex: !canonicalHost || response.status >= 400 });
        }
        const observe = createObserver(scope, env);
        if (!sameEpoch(scope, await observe(request.signal))) return unavailable();

        const url = new URL(document, canonical);
        url.search = target.search;
        const signal = AbortSignal.any([request.signal, AbortSignal.timeout(10_000)]);
        const response = await render(new Request(url, { method: request.method, signal }));
        if (response.status >= 500 || !await matchesScope(observe, scope, signal)) {
          await response.body?.cancel();
          return unavailable();
        }
        const location = response.headers.get("Location");
        if (location && new URL(location, url).origin !== canonical) {
          await response.body?.cancel();
          return unavailable();
        }
        return await respond(response, request, { noindex: !canonicalHost || isSearch || response.status >= 400, dynamic: true });
      } catch {
        return unavailable();
      }
    },
  };
}

async function matchesScope(observe, expected, signal) {
  try {
    return sameEpoch(expected, await observe(signal));
  } catch {
    return false;
  }
}
