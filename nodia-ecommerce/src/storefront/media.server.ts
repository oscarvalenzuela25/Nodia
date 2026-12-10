import axios from "axios";
import { serverOrigin } from "./bootstrap.server";
import { normalizeStorefrontHost } from "./contract";

const timeoutMs = 6000;
const maxBytes = 2 * 1024 * 1024;
const mediaIdPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const digestPattern = /^[0-9a-f]{64}$/;
const headers = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };

function unavailable() {
  return new Response(null, { status: 503, headers });
}

function storefrontMediaMissing(bytes: Uint8Array): boolean {
  if (bytes.length > 4096) return false;
  try {
    return JSON.parse(new TextDecoder().decode(bytes))?.code === "STOREFRONT_MEDIA_NOT_FOUND";
  } catch {
    return false;
  }
}

export async function loadStorefrontMedia(request: Request, id?: string, digest?: string): Promise<Response> {
  const host = normalizeStorefrontHost(new URL(request.url).hostname);
  if (!host || !id || !mediaIdPattern.test(id) || !digest || !digestPattern.test(digest)) {
    return new Response(null, { status: 404, headers });
  }

  const origin = serverOrigin(process.env.NODIA_STOREFRONT_SERVER_ORIGIN);
  const token = process.env.NODIA_STOREFRONT_INTERNAL_TOKEN;
  if (!origin || !token || !/^[0-9a-f]{64}$/i.test(token)) return unavailable();

  try {
    const response = await axios.get<ArrayBuffer>("/api/v1/ecommerce/storefront/media/" + id + "/" + digest, {
      baseURL: origin,
      headers: { "X-Nodia-Storefront-Host": host, "X-Nodia-Storefront-Key": token },
      maxRedirects: 0,
      proxy: false,
      maxContentLength: maxBytes,
      timeout: timeoutMs,
      responseType: "arraybuffer",
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(timeoutMs)]),
      validateStatus: () => true,
    });
    const bytes = new Uint8Array(response.data);
    if (response.status === 404 && storefrontMediaMissing(bytes)) {
      return new Response(null, { status: 404, headers });
    }
    if (response.status !== 200 || response.headers["content-type"] !== "image/jpeg" ||
        bytes.length < 1 || bytes.length > maxBytes) return unavailable();
    return new Response(request.method === "HEAD" ? null : bytes, {
      headers: { ...headers, "Content-Type": "image/jpeg", "Content-Length": String(bytes.length) },
    });
  } catch {
    return unavailable();
  }
}
