// The build replaces these two constants with a content hash and an exact
// allowlist. No session, plan, note, receipt, friend feed or user photo belongs here.
const CACHE = "mychef-public-" + "__ASSET_VERSION__";
const files = new Set(__PUBLIC_FILES__);
self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      await cache.addAll(
        [...files].map(
          (path) => new Request(path, { credentials: "omit", cache: "reload" }),
        ),
      );
      await self.skipWaiting();
    })(),
  );
});
self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      await Promise.all(
        (await caches.keys())
          .filter((name) => name.startsWith("mychef-public-") && name !== CACHE)
          .map((name) => caches.delete(name)),
      );
      await self.clients.claim();
    })(),
  );
});
self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (
    request.method !== "GET" ||
    url.origin !== self.location.origin ||
    url.search ||
    !files.has(url.pathname)
  )
    return;
  event.respondWith(
    (async () => {
      try {
        return await fetch(request);
      } catch (error) {
        const copy = await (await caches.open(CACHE)).match(url.pathname);
        if (copy) return copy;
        throw error;
      }
    })(),
  );
});
