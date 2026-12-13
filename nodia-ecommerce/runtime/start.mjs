import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { resolve } from "node:path";
import { CatalogDocumentCache } from "./catalog-document-cache.mjs";
import { controlledResponse, createCatalogCacheClient, privateCache } from "./catalog-cache-policy.mjs";
import { renderStorefront, storefrontBuild } from "./render.mjs";

const { createRequestListener, writeReadableStreamToWritable } = await import("@react-router/node");
const handleDocument = createRequestListener({ build: storefrontBuild, mode: "production" });
const port = Number(process.env.PORT || "3100");
if (!Number.isInteger(port) || port < 0 || port > 65535) throw new Error("Invalid preview port.");
const referenceOrigin = process.env.NODIA_ECOMMERCE_REFERENCE_ORIGIN;
const referenceHost = URL.canParse(referenceOrigin ?? "") ? new URL(referenceOrigin).host : undefined;

const cacheDirectory = process.env.NODIA_STOREFRONT_CACHE_DIR?.trim();
const documentCache = cacheDirectory ? new CatalogDocumentCache({
  directory: resolve(cacheDirectory),
  build: createHash("sha256").update(await readFile(new URL("../build/server/index.js", import.meta.url))).digest("hex"),
  revision: createCatalogCacheClient(process.env.NODIA_STOREFRONT_SERVER_ORIGIN, process.env.NODIA_STOREFRONT_INTERNAL_TOKEN),
  render: renderStorefront,
}) : null;

const assetTypes = {
  js: "text/javascript; charset=utf-8",
  css: "text/css; charset=utf-8",
  woff: "font/woff",
  woff2: "font/woff2",
};

async function serveAsset(request, response, filename, extension) {
  try {
    const asset = await readFile(new URL("../build/client/assets/" + filename, import.meta.url));
    response.writeHead(200, {
      "Content-Type": assetTypes[extension],
      "Content-Length": asset.byteLength,
      "Cache-Control": "public, max-age=31536000, immutable",
    }).end(request.method === "HEAD" ? undefined : asset);
  } catch {
    response.writeHead(404, { "Cache-Control": "private, no-store" }).end();
  }
}

async function serveWithCatalogCache(request, response, host, target) {
  const prepared = await documentCache.request(new URL("https://" + host + target), target)
    .catch(() => controlledResponse(503));
  if (response.destroyed) {
    await prepared?.body?.cancel();
    return;
  }
  if (!prepared) {
    response.setHeader("Cache-Control", privateCache);
    handleDocument(request, response);
    return;
  }
  response.writeHead(prepared.status, Object.fromEntries(prepared.headers));
  if (request.method === "HEAD" || !prepared.body) {
    response.end();
    await prepared.body?.cancel();
  } else {
    await writeReadableStreamToWritable(prepared.body, response);
  }
}

const server = createServer((request, response) => {
  const referenceHostRequested = request.headers.host?.toLowerCase() === referenceHost && referenceHost !== undefined;
  if (request.method !== "GET" && request.method !== "HEAD") {
    if (referenceHostRequested) {
      response.writeHead(404, { "Cache-Control": privateCache, "X-Robots-Tag": "noindex, nofollow" }).end();
      return;
    }
    response.writeHead(405, { Allow: "GET, HEAD", "Cache-Control": "private, no-store" }).end();
    return;
  }

  // This loopback adapter consumes HTTP Host only. Reject ambiguous authorities
  // before React Router's Node adapter constructs the Fetch request URL.
  const hosts = request.headersDistinct.host;
  const target = request.url ?? "";
  if (hosts?.length !== 1 || !/^[a-z0-9.-]+(?::\d{1,5})?$/i.test(hosts[0])
    || !target.startsWith("/") || target.startsWith("//") || /[\\#]/.test(target)
    || !URL.canParse("http://" + hosts[0] + target)) {
    response.writeHead(400, { "Cache-Control": "private, no-store" }).end();
    return;
  }

  const pathname = target.split("?", 1)[0];
  const asset = /^\/assets\/([A-Za-z0-9_.-]+\.(js|css|woff|woff2))$/.exec(pathname);
  if (asset) {
    void serveAsset(request, response, asset[1], asset[2]);
    return;
  }
  if (documentCache && !referenceHostRequested && !request.headers.cookie && !request.headers.authorization) {
    void serveWithCatalogCache(request, response, hosts[0], target).catch(() => response.destroy());
  } else {
    handleDocument(request, response);
  }
});

if (documentCache) {
  const poll = setInterval(() => { void documentCache.sweep(); }, 5000);
  poll.unref();
  server.on("close", () => clearInterval(poll));
}

server.listen(port, "127.0.0.1", () => {
  console.log("Nodia Ecommerce preview on http://127.0.0.1:" + server.address().port);
});
