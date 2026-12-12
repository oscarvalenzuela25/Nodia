/* global NODIA_PAGES_SCOPE, NODIA_PAGES_ROUTES, NODIA_PAGES_WITHDRAWN, NODIA_PAGES_PREVIEW */
import axios from "axios";
import { createRequestHandler } from "react-router";
import * as storefrontBuild from "../build/server/index.js";
import { createPagesCatalogObserver } from "./pages-catalog-authority.mjs";
import { createStablePagesWorker } from "./stable-pages-edge.mjs";

axios.defaults.adapter = "fetch";
axios.defaults.fetchOptions = { cache: "no-store", redirect: "manual" };

export default createStablePagesWorker({
  scope: NODIA_PAGES_SCOPE,
  preview: NODIA_PAGES_PREVIEW,
  routes: NODIA_PAGES_ROUTES,
  withdrawnRoutes: NODIA_PAGES_WITHDRAWN,
  render: createRequestHandler(storefrontBuild, "production"),
  createObserver(scope, bindings) {
    const { NODIA_STOREFRONT_SERVER_ORIGIN: serverOrigin, NODIA_STOREFRONT_INTERNAL_TOKEN: rendererKey } = bindings;
    const origin = new URL(serverOrigin);
    const loopback = origin.hostname === "127.0.0.1" && origin.protocol === "http:";
    if ((origin.protocol !== "https:" && !loopback) || process.env.NODIA_STOREFRONT_SERVER_ORIGIN !== serverOrigin
      || process.env.NODIA_STOREFRONT_INTERNAL_TOKEN !== rendererKey) {
      throw new Error("El renderer de Pages requiere los bindings privados del origen.");
    }
    return createPagesCatalogObserver({ host: scope.host, storeId: scope.storeId, serverOrigin, rendererKey });
  },
});
