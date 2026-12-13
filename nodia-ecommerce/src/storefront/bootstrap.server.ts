import axios from "axios";
import { z } from "zod";
import { normalizeStorefrontHost, storefrontSchema } from "./contract";
import type { StorefrontSnapshot } from "./contract";

const STOREFRONT_PATH = "/api/v1/ecommerce/storefront";
const REQUEST_TIMEOUT_MS = 4000;
const STORE_NOT_FOUND = z.object({ code: z.literal("STORE_NOT_FOUND") });
const STORE_ALIAS = z.strictObject({ canonicalHost: z.string() });

type BootstrapResult =
  | { status: 200; snapshot: StorefrontSnapshot }
  | { status: 308; canonicalHost: string }
  | { status: 404 | 503 };

export function serverOrigin(raw: string | undefined): string | null {
  if (!raw || !/^https?:\/\/[^\s/?#]+\/?$/.test(raw)) return null;
  try {
    const url = new URL(raw);
    return url.username || url.password || url.pathname !== "/" ? null : url.origin;
  } catch {
    return null;
  }
}

export async function readStorefrontJson(
  request: Request,
  path: string,
  params?: URLSearchParams,
  maxContentLength = 128 * 1024,
) {
  const host = normalizeStorefrontHost(new URL(request.url).hostname);
  const origin = serverOrigin(process.env.NODIA_STOREFRONT_SERVER_ORIGIN);
  const token = process.env.NODIA_STOREFRONT_INTERNAL_TOKEN;
  if (!host || !origin || !token || !/^[0-9a-f]{64}$/i.test(token)) return null;

  const api = axios.create({
    baseURL: origin,
    maxRedirects: 0,
    proxy: false,
    maxContentLength,
    timeout: REQUEST_TIMEOUT_MS,
    responseType: "json",
    transitional: { silentJSONParsing: false },
    validateStatus: () => true,
  });

  try {
    return await api.get<unknown>(STOREFRONT_PATH + path, {
      params,
      headers: {
        "X-Nodia-Storefront-Host": host,
        "X-Nodia-Storefront-Key": token,
        "X-Nodia-Storefront-Composition": "2",
        ...(path === "/bootstrap" && { "X-Nodia-Storefront-Discovery": "1" }),
      },
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(REQUEST_TIMEOUT_MS)]),
    });
  } catch {
    return null;
  }
}

export async function loadStorefront(request: Request): Promise<BootstrapResult> {
  const host = normalizeStorefrontHost(new URL(request.url).hostname);
  if (!host) return { status: 404 };

  const response = await readStorefrontJson(request, "/bootstrap");
  if (response?.status === 404 && STORE_NOT_FOUND.safeParse(response.data).success) {
    return { status: 404 };
  }
  if (response?.status !== 200) return { status: 503 };

  const alias = STORE_ALIAS.safeParse(response.data);
  if (alias.success) {
    const canonicalHost = normalizeStorefrontHost(alias.data.canonicalHost);
    if (canonicalHost !== alias.data.canonicalHost || canonicalHost === host) return { status: 503 };
    return { status: 308, canonicalHost };
  }

  const parsed = storefrontSchema.safeParse(response.data);
  if (!parsed.success || parsed.data.host !== host) return { status: 503 };
  return { status: 200, snapshot: parsed.data };
}
