/* Vite supplies VERSION and FILES. Resolve everything under this game's
   scope, even when other games share the same GitHub Pages origin. */
const base = self.registration.scope;
const prefix = "pleasand:" + base + ":";
const name = prefix + VERSION;
const assets = new Set(FILES.map(file => new URL(file, base).href));
const index = new URL("index.html", base).href;

self.addEventListener("install", event => {
  event.waitUntil(caches.open(name).then(cache =>
    cache.addAll(Array.from(assets, url => new Request(url, { cache: "reload" })))
  ));
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith(prefix) && key !== name) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  url.search = "";
  if (request.mode === "navigate" && (url.href === base || url.href === index)) {
    /* Look for a new build online. The same HTML runs all the query modes. */
    event.respondWith(fetch(request).catch(() => caches.match(index, { cacheName: name })));
  } else if (assets.has(request.url)) {
    event.respondWith(caches.match(request, { cacheName: name }).then(hit => hit || fetch(request)));
  }
});
