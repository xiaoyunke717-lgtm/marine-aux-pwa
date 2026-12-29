import fs from 'node:fs';
import path from 'node:path';

const distDir = path.resolve(process.cwd(), 'dist');

function walk(dir, base = '') {
  const files = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const rel = base ? `${base}/${entry.name}` : entry.name;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) files.push(...walk(full, rel));
    else if (entry.name !== 'sw.js') files.push(`./${rel}`);
  }
  return files;
}

const precacheFiles = ['./', ...walk(distDir)];
const cachePrefix = 'marine-aux-v';
const cacheVersion = `${cachePrefix}${Date.now()}`;

const swCode = `const CACHE_PREFIX = ${JSON.stringify(cachePrefix)};
const CACHE_NAME = ${JSON.stringify(cacheVersion)};
const PRECACHE_URLS = ${JSON.stringify(precacheFiles, null, 2)};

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
`;

fs.writeFileSync(path.join(distDir, 'sw.js'), swCode, 'utf8');
console.log(`Generated dist/sw.js caching ${precacheFiles.length} assets (${cacheVersion})`);
