import { index, route } from "@react-router/dev/routes";
import type { RouteConfig } from "@react-router/dev/routes";

const storefrontEntry = "routes/StorefrontPage/index.ts";
const catalogEntry = "routes/CatalogPage/index.ts";

export default [
  index(storefrontEntry, { id: "storefront-home" }),
  route("productos", catalogEntry, { id: "storefront-catalog" }),
  route("productos/:slug", "routes/ProductPage/index.ts"),
  route("categorias/:slug", catalogEntry, { id: "storefront-category" }),
  route("buscar", catalogEntry, { id: "storefront-search" }),
  route("media/:derivativeId/:digest", "routes/storefront-media.ts"),
  route("sitemap.xml", "routes/storefront-sitemap.ts"),
  route("robots.txt", "routes/storefront-robots.ts"),
  route("*", storefrontEntry),
] satisfies RouteConfig;
