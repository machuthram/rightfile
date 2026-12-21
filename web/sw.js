// Keeps RightFile's own files so it opens offline: always the network first, the saved copy only when offline.
// GitHub's answers aren't touched here (the app keeps those itself).
const CACHE = 'rightfile-v2';
const SHELL = ['./', 'style.css', 'manifest.webmanifest', 'src/app.js', 'src/match.js', 'src/device.js', 'src/github.js', 'src/catalog.js', 'src/icons.js',
  'src/native.js', 'icons/icon.svg', 'fonts/atkinson-hyperlegible-next.woff2', 'fonts/atkinson-hyperlegible-mono.woff2']; // catalog.json is kept when first fetched

self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL))); });
self.addEventListener('activate', e => e.waitUntil(caches.keys()
  .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request, { cache: 'no-cache' }) // ask the server each time, so a new version shows at once
    .then(r => { if (r.ok) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); } return r; })
    .catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || (e.request.mode === 'navigate' ? caches.match('./') : Response.error()))));
});
