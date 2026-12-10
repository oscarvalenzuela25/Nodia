import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { storefrontBuild } from "./render.mjs";

const { createRequestListener } = await import("@react-router/node");
const handleDocument = createRequestListener({ build: storefrontBuild, mode: "production" });
const port = Number(process.env.PORT || "3100");
if (!Number.isInteger(port) || port < 0 || port > 65535) throw new Error("Invalid preview port.");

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

const server = createServer((request, response) => {
  if (request.method !== "GET" && request.method !== "HEAD") {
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
  handleDocument(request, response);
});

server.listen(port, "127.0.0.1", () => {
  console.log("Nodia Ecommerce preview on http://127.0.0.1:" + server.address().port);
});
