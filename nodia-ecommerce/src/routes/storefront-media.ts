import type { LoaderFunctionArgs } from "react-router";
import { loadStorefrontMedia } from "../storefront/media.server";

export function loader({ request, params }: LoaderFunctionArgs) {
  return loadStorefrontMedia(request, params.derivativeId, params.digest);
}
