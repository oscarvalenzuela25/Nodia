import { index, route } from "@react-router/dev/routes";
import type { RouteConfig } from "@react-router/dev/routes";

const storefrontEntry = "routes/StorefrontPage/index.ts";

export default [
  index(storefrontEntry, { id: "storefront-home" }),
  route("media/:derivativeId/:digest", "routes/storefront-media.ts"),
  route("*", storefrontEntry),
] satisfies RouteConfig;
