import type { LoaderFunctionArgs } from "react-router";
import { demoReferenceHeaders, isReferenceOrigin } from "../storefront/demo.server";
import { loadStorefrontMedia } from "../storefront/media.server";

export function loader({ request, params }: LoaderFunctionArgs) {
  if (isReferenceOrigin(new URL(request.url))) return new Response(null, { status: 404, headers: demoReferenceHeaders });
  return loadStorefrontMedia(request, params.derivativeId, params.digest);
}
