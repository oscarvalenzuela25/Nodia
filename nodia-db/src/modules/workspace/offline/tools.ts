import { z } from "zod";

const manifest = z.array(z.object({
  path: z.string().regex(/^\/assets\/[\w.-]+-[\w-]{8}\.js$/),
  integrity: z.string().regex(/^sha256-[A-Za-z0-9+/]{43}=$/),
})).min(1).max(48);

async function controlPage(signal: AbortSignal) {
  const workers = navigator.serviceWorker;
  await workers.register("/offline.js", { updateViaCache: "none" });
  signal.throwIfAborted();
  if (!workers.controller) {
    await new Promise<void>((resolve, reject) => {
      workers.addEventListener("controllerchange", () => resolve(), { once: true, signal });
      signal.addEventListener("abort", () => reject(signal.reason), { once: true });
    });
  }
  if (workers.controller?.scriptURL !== new URL("/offline.js", location.origin).href) {
    throw new Error("Unexpected worker");
  }
}

async function cacheTools(signal: AbortSignal) {
  const meta = document.querySelector<HTMLMetaElement>('meta[name="nodia-tools"]');
  if (!meta?.dataset.assets || !/^[a-f0-9]{16}$/.test(meta.content)) throw new Error("Missing manifest");
  const assets = manifest.parse(JSON.parse(meta.dataset.assets));
  const name = "nodia-db-tools-v1-" + meta.content;
  const cache = await caches.open(name);
  const stored = new Set((await cache.keys()).map((key) => key.url));
  await Promise.all(assets.map(async ({ path, integrity }) => {
    const url = new URL(path, location.origin);
    if (stored.has(url.href)) return;
    const response = await fetch(url, {
      signal, integrity, mode: "same-origin", redirect: "error", credentials: "omit",
      referrerPolicy: "no-referrer", priority: "low",
    });
    const mime = response.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
    if (response.status !== 200 || (mime !== "application/javascript" && mime !== "text/javascript")) {
      throw new Error("Unexpected tool response");
    }
    await cache.put(url, response);
  }));
  // Keep two previous releases for other tabs, without touching unrelated storage.
  const previous = (await caches.keys()).filter((key) => key !== name && /^nodia-db-tools-v1-[a-f0-9]{16}$/.test(key));
  await Promise.all(previous.slice(0, -2).map((key) => caches.delete(key)));
}

async function prepare() {
  const controller = new AbortController();
  const { signal } = controller;
  const timeout = setTimeout(() => controller.abort(), 30_000);
  try {
    // WebKit can fetch this fallback face outside the service worker when a dialog first opens.
    const font = document.fonts?.load("400 1em Inter").catch(() => undefined);
    await Promise.race([
      Promise.all([controlPage(signal), cacheTools(signal), font]),
      new Promise<never>((_, reject) => signal.addEventListener("abort", () => reject(signal.reason), { once: true })),
    ]);
  } finally {
    clearTimeout(timeout);
    controller.abort();
  }
}

let pending: Promise<void> | undefined;
export function prepareTools() {
  return pending ??= prepare().finally(() => { pending = undefined; });
}
