import { readRenderedBody } from "./catalog-artifacts.mjs";
import { createCatalogCacheClient } from "./catalog-cache-policy.mjs";

export function createPagesCatalogObserver({ host, storeId, serverOrigin, rendererKey }) {
  const catalog = createCatalogCacheClient(serverOrigin, rendererKey);
  const bootstrapUrl = new URL("/api/v1/ecommerce/storefront/bootstrap", serverOrigin);
  const headers = {
    "X-Nodia-Storefront-Host": host,
    "X-Nodia-Storefront-Key": rendererKey,
    "X-Nodia-Storefront-Composition": "2",
  };

  async function readBootstrap(signal) {
    try {
      const response = await fetch(bootstrapUrl, { headers, redirect: "manual", cache: "no-store", signal });
      if (response.ok) {
        const body = await readRenderedBody(response);
        return body && JSON.parse(body.toString("utf8"));
      }
      await response.body?.cancel();
    } catch {
      // Upstream errors never disclose the renderer credential or origin.
    }
    return null;
  }

  return async signal => {
    const timeout = AbortSignal.timeout(4000);
    const capped = signal ? AbortSignal.any([signal, timeout]) : timeout;
    const [bootstrap, observed] = await Promise.all([readBootstrap(capped), catalog.read(host)]);
    if (bootstrap?.host !== host || bootstrap.storeId !== storeId || bootstrap.acceptsNewOrders !== false) {
      throw new Error("El bootstrap no confirma la tienda canónica con las compras deshabilitadas.");
    }
    if (observed.status !== 200 || observed.scope.host !== host || observed.scope.storeId !== storeId) {
      throw new Error("El catálogo ya no resuelve al host y tienda esperados.");
    }
    const { scope } = observed;
    if (bootstrap.revision !== scope.contentRevision || bootstrap.locale !== scope.locale || bootstrap.currency !== scope.currency) {
      throw new Error("El contenido público cambió durante la lectura de su revisión.");
    }
    return scope;
  };
}
