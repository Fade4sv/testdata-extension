const CACHE = 'testdata-pwa-v3';
const CORE = [
  './', './index.html', './manifest.webmanifest', './style.css', './sidepanel.js',
  './pwa.js', './theme.js', './regions.js', './lib/catalog.js', './lib/store.js',
  './lib/strings.js', './lib/utils.js', './icons/pwa-192.png', './icons/pwa-512.png',
  './icons/icon16.png', './icons/icon32.png', './icons/icon48.png', './icons/icon128.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  event.respondWith(caches.match(request).then((cached) => cached || fetch(request).then((response) => {
    if (response.ok) {
      const copy = response.clone();
      caches.open(CACHE).then((cache) => cache.put(request, copy));
    }
    return response;
  }).catch(() => request.mode === 'navigate' ? caches.match('./index.html') : Response.error())));
});
