import axios from "axios";
import { serverOrigin } from "../storefront/bootstrap.server";
import { isReferenceOrigin } from "../storefront/demo.server";

const id = "[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}";
const routes: Record<string, RegExp> = {
  GET: new RegExp("^/(cart|checkout/attempts/" + id + "|orders/" + id + ")$"),
  POST: new RegExp("^/(cart|checkout/(delivery-options|quotes|attempts|attempts/" + id + "/launch)|order-access/redeem)$"),
  PUT: new RegExp("^/cart/items/" + id + "$"),
  DELETE: new RegExp("^/cart/items/" + id + "$"),
};
export const privateHeaders = {
  "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex", "Referrer-Policy": "no-referrer",
  "X-Content-Type-Options": "nosniff", "X-Frame-Options": "DENY",
};

export function purchaseLab(url: URL) {
  const backend = serverOrigin(process.env.NODIA_STOREFRONT_SERVER_ORIGIN);
  const key = process.env.NODIA_STOREFRONT_INTERNAL_TOKEN;
  if (!/^https:\/\/[a-z0-9-]+\.example\.test$/.test(url.origin) || isReferenceOrigin(url) ||
    !process.env.NODIA_ECOMMERCE_CHECKOUT_LAB_ORIGINS?.split(",").includes(url.origin) ||
    !backend || !/^http:\/\/127\.0\.0\.1:\d+$/.test(backend) || !key || !/^[a-f0-9]{64}$/i.test(key)) return null;
  return { backend, key };
}

export function purchasePage(path: string) {
  if (path === "/carrito") return { screen: "cart" as const };
  if (path === "/checkout") return { screen: "checkout" as const };
  if (path === "/pedido/acceso") return { screen: "access" as const };
  const match = new RegExp("^/(checkout/estado|pedido)/(" + id + ")$").exec(path);
  if (match) return { screen: match[1] === "pedido" ? "order" as const : "attempt" as const, id: match[2] };
}

function denied(status: number) {
  return Response.json({ code: "UNAVAILABLE" }, { headers: privateHeaders, status });
}

async function limitedBody(request: Request, limit: number) {
  const reader = request.body?.getReader();
  if (!reader) return null;
  const bytes = new Uint8Array(limit);
  let size = 0;
  for (;;) {
    const { value, done } = await reader.read();
    if (done) return bytes.slice(0, size);
    if (size + value.length > limit) {
      await reader.cancel();
      return null;
    }
    bytes.set(value, size);
    size += value.length;
  }
}

export async function purchaseProxy(request: Request) {
  const url = new URL(request.url);
  const lab = purchaseLab(url);
  const prefix = "/api/v1/ecommerce/storefront";
  const path = url.pathname.slice(prefix.length);
  const { method, headers } = request;
  if (!lab || !url.pathname.startsWith(prefix) || url.search || !Object.hasOwn(routes, method) ||
      !routes[method].test(path)) return denied(404);
  const site = headers.get("Sec-Fetch-Site");
  if ((site && site !== "same-origin") || (method !== "GET" && headers.get("Origin") !== url.origin)) return denied(403);

  const upstream = new Headers({ "X-Nodia-Storefront-Host": url.hostname, "X-Nodia-Storefront-Key": lab.key });
  const cookies = headers.get("Cookie")?.split(";").map(pair => pair.trim())
    .filter(pair => /^__Host-nodia-(cart|order)=[a-f0-9]{64}$/.test(pair));
  if (cookies?.length) upstream.set("Cookie", cookies.join("; "));
  for (const name of ["Origin", "Idempotency-Key", "If-Match", "X-CSRF-Token", "Sec-Fetch-Site", "Sec-Fetch-User", "Sec-Fetch-Mode", "Sec-Fetch-Dest"]) {
    const value = headers.get(name);
    if (value) upstream.set(name, value);
  }
  const launch = path.endsWith("/launch");
  const resume = () => new Response(null, { status: 303, headers: {
    ...privateHeaders, Location: "/checkout/estado/" + path.split("/")[3],
  } });
  try {
    let body;
    if (method === "POST" || method === "PUT") {
      const type = launch ? "application/x-www-form-urlencoded" : "application/json";
      if (headers.get("Content-Type")?.split(";")[0] !== type) return denied(415);
      body = await limitedBody(request, 16384);
      if (!body) return denied(413);
      upstream.set("Content-Type", type);
    }
    // Node fetch rewrites Sec-Fetch-Mode to cors, which would invalidate a real document launch.
    const response = await axios.request<string>({
      url: lab.backend + url.pathname, method, headers: Object.fromEntries(upstream),
      data: body && Buffer.from(body), responseType: "text", maxContentLength: 512 * 1024,
      maxRedirects: 0, proxy: false, timeout: 12000, signal: request.signal, validateStatus: () => true,
    });
    const output = new Headers(privateHeaders);
    const rawType = response.headers["content-type"];
    const type = typeof rawType === "string" ? rawType.split(";")[0] : undefined;
    if (launch) {
      const location = response.headers.location;
      if (response.status === 303 && url.hostname === 'market-piloto.example.test' && typeof location === 'string' &&
          /^https:\/\/test\.pay\.fintoc\.com\/cs_[A-Za-z0-9_-]{1,128}$/.test(location)) {
        output.set('Location', location);
        return new Response(null, { status: 303, headers: output });
      }
      const csp = response.headers["content-security-policy"];
      if (response.status !== 200 || type !== "text/html" || typeof csp !== "string" ||
          !csp.includes("; form-action https://payments.invalid/launch;")) return resume();
      output.set("Content-Security-Policy", csp);
    } else {
      if (type !== "application/json" || (response.status >= 300 && response.status < 400)) return denied(502);
      for (const cookie of response.headers["set-cookie"] ?? []) {
        if (/^__Host-nodia-(cart|order)=[a-f0-9]{64};/.test(cookie) &&
            ["Path=/", "HttpOnly", "Secure", "SameSite=Lax"].every(flag => cookie.split("; ").includes(flag))) {
          output.append("Set-Cookie", cookie);
        }
      }
      const csrf = response.headers["x-csrf-token"];
      if (csrf && /^[a-f0-9]{64}$/.test(csrf)) output.set("X-CSRF-Token", csrf);
    }
    output.set("Content-Type", type + "; charset=utf-8");
    return new Response(response.data, { status: response.status, headers: output });
  } catch {
    return launch ? resume() : denied(503);
  }
}
