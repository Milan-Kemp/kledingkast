// Service worker: sits between the site and the internet, and keeps a copy of the site so it also opens offline.
// It never touches your clothes. Those are in IndexedDB.

const CACHE = "site";
const FILES = [
  "./", "style.css", "wardrobe.js", "storage.js", "app.js", "outfits.js", "mix.js", "overview.js", "closet.js", "install.js",
  "worker.js", "kinds.js", "manifest.webmanifest", "icon-180.png", "icon-192.png", "icon-512.png",
];

self.addEventListener("install", (event) => {
  self.skipWaiting();
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FILES.map((file) => new Request(file, { cache: "reload" })))));
});
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

// Internet first, so a new version is there at once. The copy is only for when there is no internet.
// shortcut: on very slow internet you wait, use the copy after a few seconds if that annoys
self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET" || new URL(request.url).origin !== location.origin) return; // models have their own cache
  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);
      try {
        const response = await fetch(request);
        if (response.ok) event.waitUntil(cache.put(request, response.clone()));
        return response;
      } catch (error) {
        const copy = await cache.match(request, { ignoreSearch: true });
        if (copy) return copy;
        throw error;
      }
    })(),
  );
});
