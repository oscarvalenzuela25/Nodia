import createCache from "@emotion/cache";
import { CacheProvider } from "@emotion/react";
import createEmotionServer from "@emotion/server/create-instance";
import { renderToReadableStream } from "react-dom/server";
import { ServerRouter } from "react-router";
import type { EntryContext } from "react-router";

export default async function handleRequest(
  request: Request,
  status: number,
  headers: Headers,
  context: EntryContext,
) {
  const cache = createCache({ key: "storefront" });
  const emotion = createEmotionServer(cache);
  const stream = await renderToReadableStream(
    <CacheProvider value={cache}>
      <ServerRouter context={context} url={request.url} />
    </CacheProvider>,
    { signal: request.signal },
  );
  await stream.allReady;
  const html = await new Response(stream).text();
  const css = emotion.constructStyleTagsFromChunks(emotion.extractCriticalToChunks(html));

  headers.set("Content-Type", "text/html; charset=utf-8");
  headers.set("Cache-Control", "private, no-store");
  const url = new URL(request.url);
  if (status >= 400 || url.pathname.replace(/\/$/, "") === "/buscar" || url.hostname.replace(/\.$/, "").endsWith(".test")) {
    headers.set("X-Robots-Tag", "noindex");
  }
  if (status === 503) headers.set("Retry-After", "30");
  return new Response(html.replace("</head>", () => css + "</head>"), { status, headers });
}
