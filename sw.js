const CACHE_PREFIX = "kaqchikel-offline-";
const CACHE_NAME = "kaqchikel-offline-v10";

self.addEventListener("install", (event) => {
  const scope = self.registration.scope;
  const files = [
    scope,
    new URL("index.html", scope).href,
    new URL("icono.png", scope).href,
    new URL("manifest.json", scope).href
  ];
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      for (const file of files) {
        try {
          const res = await fetch(file, { cache: "reload" });
          if (res && res.ok) await cache.put(file, res);
        } catch (_) {}
      }
    })
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((k) => k.startsWith(CACHE_PREFIX) && k !== CACHE_NAME)
          .map((k) => caches.delete(k))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  if (req.mode === "navigate") {
    event.respondWith(
      caches.open(CACHE_NAME).then(async (cache) => {
        const scope = self.registration.scope;
        const indexUrl = new URL("index.html", scope).href;
        const cached =
          (await cache.match(req, { ignoreSearch: true })) ||
          (await cache.match(indexUrl, { ignoreSearch: true })) ||
          (await cache.match(scope, { ignoreSearch: true }));
        if (cached) {
          fetch(req)
            .then((res) => {
              if (res && res.ok) cache.put(indexUrl, res.clone());
            })
            .catch(() => {});
          return cached;
        }
        try {
          const netRes = await fetch(req);
          if (netRes && netRes.ok) cache.put(indexUrl, netRes.clone());
          return netRes;
        } catch (_) {
          return Response.error();
        }
      })
    );
    return;
  }

  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then(
      (cached) =>
        cached ||
        fetch(req)
          .then((res) => {
            if (res && res.ok) {
              const copy = res.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
            }
            return res;
          })
          .catch(() => new Response("", { status: 504 }))
    )
  );
});
