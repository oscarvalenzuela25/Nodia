import { pagesProjectHost } from "./pages-hosts.mjs";

export const referencePagesBranch = "ec-f1-21e-reference";
export const referencePagesOrigin = `https://${referencePagesBranch}.${pagesProjectHost}`;
export const referencePagesMarker = "ecommerce-reference-build.json";

const documentRoutes = new Set(["/demo", "/preview", "/demo/scenario"]);
const privateHeaders = {
  "Cache-Control": "private, no-store",
  "Referrer-Policy": "no-referrer",
  "X-Content-Type-Options": "nosniff",
  "X-Robots-Tag": "noindex, nofollow",
};

function statusResponse(status, extraHeaders = {}, body = null) {
  return new Response(body, { status, headers: { ...privateHeaders, ...extraHeaders } });
}

export function createReferencePagesWorker(render) {
  return {
    async fetch(request) {
      const url = new URL(request.url);
      const { method } = request;
      if (url.origin !== referencePagesOrigin || (method !== "GET" && method !== "HEAD")) {
        return statusResponse(404);
      }
      const pathname = url.pathname.replace(/\/$/, "") || "/";
      if (pathname === "/") return statusResponse(302, { Location: "/demo" });
      if (pathname === "/robots.txt") {
        return statusResponse(200, { "Content-Type": "text/plain; charset=utf-8" },
          method === "HEAD" ? null : "User-agent: *\nDisallow: /\n");
      }
      if (!documentRoutes.has(pathname)) return statusResponse(404);

      try {
        // The browser establishes its own channel. No session headers go into the document.
        const response = await render(new Request(url, { method, signal: request.signal }));
        const headers = new Headers(response.headers);
        if (response.status !== 200 || !headers.has("Content-Security-Policy")) {
          await response.body?.cancel();
          return statusResponse(503, { "Retry-After": "5" });
        }
        headers.delete("Set-Cookie");
        for (const [key, value] of Object.entries(privateHeaders)) headers.set(key, value);
        if (method === "HEAD") await response.body?.cancel();
        return new Response(method === "HEAD" ? null : response.body, { status: 200, headers });
      } catch {
        return statusResponse(503, { "Retry-After": "5" });
      }
    },
  };
}
