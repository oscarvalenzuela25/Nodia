import type { ReactNode } from "react";
import { data, Links, Outlet, redirectDocument, Scripts, useRouteLoaderData } from "react-router";
import type { Route } from "./+types/root";
import { StorefrontLayout, StorefrontStatus } from "./StorefrontLayout";
import { StorefrontProviders } from "./providers/StorefrontProviders";
import { loadStorefront } from "./storefront/bootstrap.server";
import { loadStorefrontView, privateCacheHeaders, storefrontProblem, storefrontRedirect } from "./storefront/catalog.server";
import { demoReferenceHeaders, demoViewerPath, isReferenceOrigin, referenceClientOrigin, referenceViewerMode } from "./storefront/demo.server";
import { privateHeaders, purchaseLab, purchasePage } from "./commerce/transport.server";
import { storefrontPath, storefrontRoute, visibleStorefrontPages } from "./storefront/pages";
import stylesheet from "./global.css?url";

export function links() {
  return [
    { rel: "stylesheet", href: stylesheet },
    { rel: "icon", href: "data:," },
  ];
}

export async function loader({ request }: Route.LoaderArgs) {
  const url = new URL(request.url);
  if (isReferenceOrigin(url)) {
    const clientOrigin = referenceClientOrigin(url);
    if (clientOrigin && url.pathname === "/") throw redirectDocument(demoViewerPath, { headers: demoReferenceHeaders });
    const mode = referenceViewerMode(url.pathname);
    if (clientOrigin && mode) return data({ page: "reference" as const, clientOrigin, mode }, { headers: demoReferenceHeaders });
    throw new Response(null, { status: 404, headers: demoReferenceHeaders });
  }
  const lab = Boolean(purchaseLab(url));
  const purchase = purchasePage(url.pathname);
  if (purchase) {
    if (!lab) throw storefrontProblem(404);
    if (url.search) throw redirectDocument(url.pathname, { headers: privateHeaders });
    const result = await loadStorefront(request);
    if (result.status !== 200) throw storefrontProblem(result.status === 503 ? 503 : 404);
    const { content, host, storeId, revision, displayName, locale, theme } = result.snapshot;
    return data({
      page: "commerce" as const, lab, host, storeId, revision, displayName, locale, theme,
      pages: visibleStorefrontPages(content), contact: content.contact, purchase,
    }, { headers: { ...privateHeaders, ...(purchase.screen === "attempt" && { "Referrer-Policy": "same-origin" }) } });
  }
  const route = storefrontRoute(url);
  if (!route) throw storefrontProblem(404);
  const result = await loadStorefront(request);
  if (result.status === 308) {
    if (route.page === "product" && route.variant === null) throw storefrontProblem(404);
    if ((route.page === "products" || route.page === "category" || route.page === "collection") && route.number === null) throw storefrontProblem(400);
    if (route.page === "search" && route.invalid) throw storefrontProblem(400);
    throw storefrontRedirect(result.canonicalHost, storefrontPath(route));
  }
  if (result.status !== 200) throw storefrontProblem(result.status);

  const view = await loadStorefrontView(request, result.snapshot, route);
  if (lab) view.lab = true;
  if (view.page === "search" && view.problem) {
    return data(view, { status: view.problem === "expired" ? 409 : 400, headers: privateCacheHeaders });
  }
  if ((view.page === "products" || view.page === "category" || view.page === "collection") && view.filterProblem) {
    return data(view, { status: view.filterProblem === "invalid" ? 400 : 503, headers: privateCacheHeaders });
  }
  return data(view, { headers: privateCacheHeaders });
}

export function headers({ loaderHeaders, errorHeaders }: Route.HeadersArgs) {
  const headers = new Headers(errorHeaders ?? loaderHeaders);
  headers.set("Cache-Control", privateCacheHeaders["Cache-Control"]);
  return headers;
}

export function Layout({ children }: { children: ReactNode }) {
  const view = useRouteLoaderData<typeof loader>("root");
  const storefront = view?.page === "reference" ? undefined : view;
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
