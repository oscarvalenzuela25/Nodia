import createCache from "@emotion/cache";
import { CacheProvider } from "@emotion/react";
import createEmotionServer from "@emotion/server/create-instance";
import { renderToReadableStream } from "react-dom/server";
import { ServerRouter } from "react-router";
import type { EntryContext } from "react-router";
import { readCatalogFilters } from "./storefront/catalog-filters";
import { demoDocumentPolicy, demoReferenceHeaders, isReferenceOrigin, referenceClientOrigin, referenceViewerMode } from "./storefront/demo.server";

export default async function handleRequest(
  request: Request,
  status: number,
  headers: Headers,
  context: EntryContext,
) {
  const url = new URL(request.url);
  const reference = isReferenceOrigin(url);
  const clientOrigin = referenceViewerMode(url.pathname) ? referenceClientOrigin(url) : null;
  const nonce = clientOrigin ? crypto.randomUUID() : undefined;
  if (reference) {
    for (const [header, value] of Object.entries(demoReferenceHeaders)) headers.set(header, value);
    if (clientOrigin && nonce) headers.set("Content-Security-Policy", demoDocumentPolicy(clientOrigin, nonce));
  }
  const cache = createCache({ key: "storefront" });
  const emotion = createEmotionServer(cache);
  const stream = await renderToReadableStream(
    <CacheProvider value={cache}>
      <ServerRouter context={context} url={request.url} nonce={nonce} />
    </CacheProvider>,
    { signal: request.signal },
  );
  await stream.allReady;
  const html = await new Response(stream).text();
  const css = emotion.constructStyleTagsFromChunks(emotion.extractCriticalToChunks(html));

  headers.set("Content-Type", "text/html; charset=utf-8");
  headers.set("Cache-Control", "private, no-store");
  if (!reference && (status >= 400 || url.pathname.replace(/\/$/, "") === "/buscar" ||
      readCatalogFilters(url.searchParams) || url.hostname.replace(/\.$/, "").endsWith(".test"))) {
    headers.set("X-Robots-Tag", "noindex");
  }
  if (status === 503) headers.set("Retry-After", "30");
  return new Response(html.replace("</head>", () => css + "</head>"), { status, headers });
}
