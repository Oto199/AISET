// AISET service worker: opens instantly and works offline with the last schedule it saw.
// VERSION is replaced by scripts/build.mjs with a hash of the site, so every deploy replaces the old cache.
const VERSION = '__VERSION__';
const CACHE = 'aiset-' + VERSION;
const CORE = ['./', 'index.html', 'app.js', 'social.js', 'scenes.js', 'pages.js', 'tunnel.js', 'wow.js', 'fx.js', 'timetable.js', 'matrix.js', 'clash.js', 'matrix-logic.js', 'communities.json', 'i18n.js', 'logic.js', 'firebase.js', 'firebase-config.js', 'schedule.json', 'manifest.webmanifest', 'icons/icon-192.png?v=3', 'icons/favicon-64.png?v=3', 'icons/com-united.webp', 'icons/com-unfiltered.webp'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('aiset-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.pathname.startsWith('/__/')) return; // Firebase's own sign-in pages
  // The page, its scripts and the schedule: network first, the cached copy when offline. All of them together, because after
  // a deploy a new page with old cached scripts would break.
  if (url.origin === location.origin && !url.pathname.includes('/icons/')) {
    // no-cache: always ask the server whether it changed, whatever the browser's own cache thinks.
    e.respondWith(fetch(req, req.mode === 'navigate' ? undefined : { cache: 'no-cache' }).then((res) => { if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); } return res; })
      .catch(() => caches.match(req).then((r) => r || (req.mode === 'navigate' ? caches.match('index.html') : Response.error()))));
    return;
  }
  // Icons, fonts and the versioned Firebase SDK: from the cache, fetched once.
  if (url.origin === location.origin || url.hostname === 'www.gstatic.com' || url.hostname === 'fonts.gstatic.com' || url.hostname === 'fonts.googleapis.com') {
    e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((res) => {
      if (res.ok || res.type === 'opaque') { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
      return res;
    })));
  }
  // Everything else (sign-in, Firestore) goes straight to the network.
});
