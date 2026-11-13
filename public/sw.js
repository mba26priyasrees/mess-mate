const V = 'mess-mate-v1';
self.addEventListener('install', e => { self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
// network-first for pages, cache-first for static assets; the menu is bundled so it works offline once visited
self.addEventListener('fetch', e => {
  const r = e.request; if (r.method !== 'GET' || !r.url.startsWith(self.location.origin)) return;
  const isAsset = /\/_next\/static\/|\.(png|svg|woff2?|css|js)$/.test(new URL(r.url).pathname);
  e.respondWith(isAsset
    ? caches.match(r).then(c => c || fetch(r).then(res => { const cp = res.clone(); caches.open(V).then(ch => ch.put(r, cp)); return res; }))
    : fetch(r).then(res => { const cp = res.clone(); caches.open(V).then(ch => ch.put(r, cp)); return res; }).catch(() => caches.match(r).then(c => c || caches.match('/'))));
});
