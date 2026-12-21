// Keeps RightFile's own files so it opens offline: always the network first, the saved copy only when offline.
// GitHub's answers aren't touched here (the app keeps those itself).
const CACHE = 'rightfile-v4';
const SHELL = ['./', 'manifest.webmanifest', 'icons/icon.svg']; // the built scripts, styles and fonts are kept as they are first fetched (their names change each build)

self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL))); });
self.addEventListener('activate', e => e.waitUntil(caches.keys()
  .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request, { cache: 'no-cache' }) // ask the server each time, so a new version shows at once
    .then(r => { if (r.ok) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); } return r; })
    .catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || (e.request.mode === 'navigate' ? caches.match('./') : Response.error()))));
});
