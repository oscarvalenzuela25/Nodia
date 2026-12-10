import type { ReactNode } from "react";
import { Links, Outlet, redirectDocument, Scripts, useRouteLoaderData } from "react-router";
import type { Route } from "./+types/root";
import { StorefrontLayout, StorefrontStatus } from "./StorefrontLayout";
import { StorefrontProviders } from "./providers/StorefrontProviders";
import { loadStorefront } from "./storefront/bootstrap.server";
import { storefrontPage, storefrontPaths } from "./storefront/pages";
import type { StorefrontView } from "./storefront/pages";
import stylesheet from "./global.css?url";

export function links() {
  return [
    { rel: "stylesheet", href: stylesheet },
    { rel: "icon", href: "data:," },
  ];
}

export async function loader({ request }: Route.LoaderArgs): Promise<StorefrontView> {
  const page = storefrontPage(new URL(request.url).pathname);
  if (!page) throw new Response(null, { status: 404 });
  const result = await loadStorefront(request);
  if (result.status === 308) {
    throw redirectDocument("https://" + result.canonicalHost + storefrontPaths[page], {
      status: 308,
      headers: { "Cache-Control": "private, no-store" },
    });
  }
  if (result.status !== 200) throw new Response(null, { status: result.status });

  const { content, host, revision, displayName, locale, theme } = result.snapshot;
  const section = content[page];
  if (!section) throw new Response(null, { status: 404 });
  return { host, revision, displayName, locale, theme, page, section, showAbout: content.about !== null };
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
