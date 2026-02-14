/* sw.js
   Simple cache-first service worker for PWA.
   Caches static assets and recipes.json so the app works offline after first visit.
*/

const CACHE_NAME = 'ramadan-recipes-v1';
const ASSETS = [
  './',
  './index.html',
  './styles.css',
  './script.js',
  './manifest.json',
  './offline.html',
  './images/placeholder.jpg',
  './images/icon-192.png',
  './images/icon-512.png',
  './recipes.json'
];

// Install: cache assets
self.addEventListener('install', event => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => cache.addAll(ASSETS))
  );
});

// Activate: cleanup old caches
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys => Promise.all(
      keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k))
    ))
  );
  self.clients.claim();
});

// Fetch: cache-first for known assets, network-first fallback for others
self.addEventListener('fetch', event => {
  const req = event.request;
  const url = new URL(req.url);

  // Only handle GET requests
  if (req.method !== 'GET') return;

  // For navigation requests, try cache then network, fallback to offline page
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req).then(res => {
        // update cache with latest index.html
        const copy = res.clone();
        caches.open(CACHE_NAME).then(cache => cache.put('./', copy));
        return res;
      }).catch(() => caches.match('./offline.html'))
    );
    return;
  }

  // For known assets: cache-first
  if (ASSETS.includes(url.pathname) || ASSETS.includes(url.pathname.replace(/^\/+/,''))) {
    event.respondWith(
      caches.match(req).then(cached => cached || fetch(req).then(networkRes => {
        caches.open(CACHE_NAME).then(cache => cache.put(req, networkRes.clone()));
        return networkRes;
      }).catch(() => caches.match('./offline.html')))
    );
    return;
  }

  // For other requests: try network then cache
  event.respondWith(
    fetch(req).then(networkRes => {
      // optionally cache dynamic content like images
      return networkRes;
    }).catch(() => caches.match(req).then(cached => cached || caches.match('./offline.html')))
  );
});
