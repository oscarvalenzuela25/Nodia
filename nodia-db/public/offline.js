// Only the workspace writes these caches, using the build's list of integrity-checked tools.
self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

async function tool(request) {
  try {
    const names = (await caches.keys()).filter((name) => /^nodia-db-tools-v1-[0-9a-f]{16}$/.test(name));
    for (const cacheName of names.reverse()) {
      // Use the same URL key as cache.put. A module request may add Origin (Vary: Origin).
      const cached = await caches.match(request.url, { cacheName });
      if (cached) return cached;
    }
  } catch {
    // If the browser revokes storage, the normal online path remains available.
  }
  return fetch(request);
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET" || !["script", "worker"].includes(request.destination)) return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || url.search || !/^\/assets\/[\w.-]+-[\w-]{8}\.js$/.test(url.pathname)) return;
  event.respondWith(tool(request));
});
