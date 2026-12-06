// Offline működés: az app fájljai a gyorsítótárból jönnek, a háttérben frissülnek.
const VERSION = 'lagree-v6';
const ASSETS = [
  './',
  'index.html',
  'manifest.webmanifest',
  'css/app.css',
  'js/app.js',
  'js/env.js',
  'js/anim.js', 'js/figure.js',
  'js/anim-specs.js',
  'js/machine.js',
  'js/muscles.js',
  'js/modifications.js',
  'js/router.js',
  'js/util.js',
  'js/store.js',
  'js/exercises.js',
  'js/ui.js',
  'js/ink.js',
  'js/print.js',
  'js/views/week.js',
  'js/views/session-editor.js',
  'js/views/plans.js',
  'js/views/plan-editor.js',
  'js/views/library.js',
  'js/views/pickers.js',
  'js/views/settings.js',
  'data/exercises.json',
  'icons/apple-touch-icon.png',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/favicon-32.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith(
    caches.open(VERSION).then(async (cache) => {
      const cached = await cache.match(req, { ignoreSearch: true });
      const network = fetch(req)
        .then((res) => {
          if (res.ok) cache.put(req, res.clone());
          return res;
        })
        .catch(() => null);
      if (cached) {
        e.waitUntil(network);
        return cached;
      }
      const res = await network;
      if (res) return res;
      if (req.mode === 'navigate') return (await cache.match('index.html')) || Response.error();
      return Response.error();
    })
  );
});
