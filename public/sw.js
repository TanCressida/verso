// Service worker Verso : coque en cache d'abord, jamais de réponse d'API en cache.
const VERSION = '__VERSION__';
const CACHE = `verso-shell-${VERSION}`;
const PRECACHE = __PRECACHE__;

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(PRECACHE.map((u) => new Request(u, { cache: 'reload' })))));
});
self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith('verso-shell-') && k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});
self.addEventListener('message', (e) => { if (e.data === 'skip') self.skipWaiting(); });
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    if (req.mode === 'navigate') {
      try {
        const net = fetch(req, { cache: 'no-cache' }).then((fresh) => { if (fresh.ok) cache.put('./index.html', fresh.clone()); return fresh; });
        const cached = (await cache.match('./index.html')) || (await cache.match('./'));
        // Réseau lent ou absent : la copie locale part après 2,5 s, la mise à jour continue en tâche de fond.
        const first = await Promise.race([net.catch(() => null), new Promise((r) => setTimeout(() => r(cached ? 'slow' : null), 2500))]);
        if (first && first !== 'slow' && first.ok) return first;
        if (cached) return cached;
      } catch {}
      return (await cache.match('./index.html')) || (await cache.match('./')) || Response.error();
    }
    const hit = await cache.match(req, { ignoreSearch: true });
    if (hit) return hit;
    try { const r = await fetch(req); if (r.ok) cache.put(req, r.clone()); return r; } catch { return Response.error(); }
  })());
});
