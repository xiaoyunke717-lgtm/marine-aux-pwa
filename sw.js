const CACHE_PREFIX = "marine-aux-v";
const CACHE_NAME = "marine-aux-v1798541369750";
const PRECACHE_URLS = [
  "./",
  "./assets/index-CaXZrY6a.js",
  "./assets/index-CGcl4oKo.css",
  "./diagrams/sa-1.png",
  "./diagrams/sa-2.png",
  "./diagrams/sa-3.png",
  "./diagrams/sa-4.png",
  "./diagrams/sa-5.png",
  "./diagrams/sa-7.png",
  "./diagrams/sys-1.png",
  "./diagrams/sys-2.png",
  "./diagrams/sys-3.png",
  "./diagrams/sys-4.png",
  "./diagrams/sys-5.png",
  "./diagrams/sys-6.png",
  "./diagrams/sys-7.png",
  "./icons/icon-180.png",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./index.html",
  "./manifest.webmanifest"
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(PRECACHE_URLS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith(CACHE_PREFIX) && k !== CACHE_NAME).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || !url.href.startsWith(self.registration.scope)) return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(req, { ignoreSearch: true });
    if (cached) return cached;
    try {
      const res = await fetch(req);
      if (res && res.status === 200) {
        try { await cache.put(req, res.clone()); } catch { /* A full cache must not break online use. */ }
      }
      return res;
    } catch {
      if (req.mode === 'navigate') {
        const home = await cache.match(new URL('./index.html', self.registration.scope).href);
        if (home) return home;
      }
      return new Response('Offline', { status: 503 });
    }
  })());
});
