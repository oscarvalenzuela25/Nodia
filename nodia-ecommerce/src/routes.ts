import { index, route } from "@react-router/dev/routes";
import type { RouteConfig } from "@react-router/dev/routes";

const storefrontEntry = "routes/StorefrontPage/index.ts";
const catalogEntry = "routes/CatalogPage/index.ts";

export default [
  index(storefrontEntry, { id: "storefront-home" }),
  route("demo", "routes/DemoStorefrontPage/DemoStorefrontPage.tsx"),
  route("preview", "routes/ReferenceStorefrontPage/ReferenceStorefrontPage.tsx", { id: "reference-private-preview" }),
  route("demo/scenario", "routes/ReferenceStorefrontPage/ReferenceStorefrontPage.tsx", { id: "reference-scenario-preview" }),
  route("productos", catalogEntry, { id: "storefront-catalog" }),
  route("productos/:slug", "routes/ProductPage/index.ts"),
  route("categorias/:slug", catalogEntry, { id: "storefront-category" }),
  route("colecciones/:slug", catalogEntry, { id: "storefront-collection" }),
  route("carrito", "routes/CommercePage/index.ts", { id: "cart" }),
  route("checkout", "routes/CommercePage/index.ts", { id: "checkout" }),
  route("checkout/estado/:attemptId", "routes/CommercePage/index.ts", { id: "attempt" }),
  route("pedido/:orderId", "routes/CommercePage/index.ts", { id: "order" }),
  route("api/v1/ecommerce/storefront/*", "routes/commerce-api.ts"),
  route("catalogo/lote", "routes/catalog-batch.ts"),
  route("buscar", catalogEntry, { id: "storefront-search" }),
  route("media/:derivativeId/:digest", "routes/storefront-media.ts"),
  route("sitemap.xml", "routes/storefront-sitemap.ts"),
  route("robots.txt", "routes/storefront-robots.ts"),
  route("*", storefrontEntry),
] satisfies RouteConfig;
