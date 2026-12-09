// Minimal offline-first service worker. Cache-first with background refresh.
// Relative to registration scope so it works under /<repo>/ on GitHub Pages.
// ponytail: caches as assets are fetched on first visit; no precache manifest.
// Upgrade path: use Workbox/vite-plugin-pwa when hashed precache is needed.
const CACHE = 'logiplay-v1';

self.addEventListener('install', (event) => {
  const root = self.registration.scope;
  event.waitUntil(
    caches.open(CACHE).then((c) => c.addAll([root, `${root}manifest.webmanifest`, `${root}icon.svg`])),
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))),
    ),
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  if (new URL(req.url).origin !== self.location.origin) return;

  event.respondWith(
    caches.match(req).then((cached) => {
      const network = fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(req, copy));
          }
          return res;
        })
        .catch(() => cached || caches.match(self.registration.scope));
      return cached || network;
    }),
  );
});