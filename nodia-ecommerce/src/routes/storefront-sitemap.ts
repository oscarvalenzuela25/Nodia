import type { LoaderFunctionArgs } from "react-router";
import { loadStorefront } from "../storefront/bootstrap.server";
import { privateCacheHeaders, readCatalogUrls, storefrontProblem, storefrontRedirect } from "../storefront/catalog.server";
import { demoReferenceHeaders, isReferenceOrigin } from "../storefront/demo.server";
import { storefrontPaths, visibleStorefrontPages } from "../storefront/pages";

export async function loader({ request }: LoaderFunctionArgs) {
  if (isReferenceOrigin(new URL(request.url))) return new Response(null, { status: 404, headers: demoReferenceHeaders });
  const storefront = await loadStorefront(request);
  if (storefront.status === 308) throw storefrontRedirect(storefront.canonicalHost, "/sitemap.xml");
  if (storefront.status !== 200) throw storefrontProblem(storefront.status);
  const { host, content } = storefront.snapshot;
  const { items } = await readCatalogUrls(request, storefront.snapshot.catalogDiscovery);
  const fixed = visibleStorefrontPages(content).map(page => storefrontPaths[page]);
  const paths = new Map<string, string | undefined>(fixed.map(path => [path, undefined]));
  for (const item of items) paths.set(item.path, item.lastModified);
  if (paths.size > 50000) throw storefrontProblem(503);

  const entries = [...paths].map(([path, lastModified]) => (
    "<url><loc>https://" + host + path + "</loc>" +
    (lastModified ? "<lastmod>" + lastModified + "</lastmod>" : "") + "</url>"
  ));
  const xml = '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' + entries.join("") + "</urlset>";
  return new Response(xml, {
    headers: { ...privateCacheHeaders, "Content-Type": "application/xml; charset=utf-8" },
  });
}
