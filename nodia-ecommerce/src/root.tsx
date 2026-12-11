import type { ReactNode } from "react";
import { data, Links, Outlet, Scripts, useRouteLoaderData } from "react-router";
import type { Route } from "./+types/root";
import { StorefrontLayout, StorefrontStatus } from "./StorefrontLayout";
import { StorefrontProviders } from "./providers/StorefrontProviders";
import { loadStorefront } from "./storefront/bootstrap.server";
import { loadStorefrontView, privateCacheHeaders, storefrontProblem, storefrontRedirect } from "./storefront/catalog.server";
import { storefrontPath, storefrontRoute } from "./storefront/pages";
import stylesheet from "./global.css?url";

export function links() {
  return [
    { rel: "stylesheet", href: stylesheet },
    { rel: "icon", href: "data:," },
  ];
}

export async function loader({ request }: Route.LoaderArgs) {
  const route = storefrontRoute(new URL(request.url));
  if (!route) throw storefrontProblem(404);
  const result = await loadStorefront(request);
  if (result.status === 308) {
    if (route.page === "product" && route.variant === null) throw storefrontProblem(404);
    if ((route.page === "products" || route.page === "category") && route.number === null) throw storefrontProblem(400);
    if (route.page === "search" && route.invalid) throw storefrontProblem(400);
    throw storefrontRedirect(result.canonicalHost, storefrontPath(route));
  }
  if (result.status !== 200) throw storefrontProblem(result.status);

  const view = await loadStorefrontView(request, result.snapshot, route);
  if (view.page === "search" && view.problem) {
    return data(view, { status: view.problem === "expired" ? 409 : 400, headers: privateCacheHeaders });
  }
  return data(view, { headers: privateCacheHeaders });
}

export function headers() {
  return privateCacheHeaders;
}

export function Layout({ children }: { children: ReactNode }) {
  const storefront = useRouteLoaderData<typeof loader>("root");
  const locale = storefront?.locale ?? "es";

  return (
    <html lang={locale}>
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <Links />
      </head>
      <body>
        <StorefrontProviders locale={locale} colors={storefront?.theme}>
          <StorefrontLayout storefront={storefront}>{children}</StorefrontLayout>
        </StorefrontProviders>
        <Scripts />
      </body>
    </html>
  );
}

export default function Root({ loaderData }: Route.ComponentProps) {
  return <Outlet context={loaderData} />;
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  return <StorefrontStatus error={error} />;
}
