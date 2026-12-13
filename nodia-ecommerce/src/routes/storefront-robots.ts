import type { LoaderFunctionArgs } from "react-router";
import { loadStorefront } from "../storefront/bootstrap.server";
import { privateCacheHeaders, storefrontProblem, storefrontRedirect } from "../storefront/catalog.server";
import { demoReferenceHeaders, isReferenceOrigin } from "../storefront/demo.server";

export async function loader({ request }: LoaderFunctionArgs) {
  if (isReferenceOrigin(new URL(request.url))) {
    return new Response("User-agent: *\nAllow: /\n", {
      headers: { ...demoReferenceHeaders, "Content-Type": "text/plain; charset=utf-8" },
    });
  }
  const storefront = await loadStorefront(request);
  if (storefront.status === 308) throw storefrontRedirect(storefront.canonicalHost, "/robots.txt");
  if (storefront.status !== 200) throw storefrontProblem(storefront.status);
  return new Response(
    "User-agent: *\nAllow: /\nSitemap: https://" + storefront.snapshot.host + "/sitemap.xml\n",
    { headers: { ...privateCacheHeaders, "Content-Type": "text/plain; charset=utf-8" } },
  );
}
