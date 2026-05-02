/* Ultra-aggressive caching service worker */
const CACHE_VERSION = 'v4';
const STATIC_CACHE = `studynest-static-${CACHE_VERSION}`;
const DYNAMIC_CACHE = `studynest-dynamic-${CACHE_VERSION}`;
const API_CACHE = `studynest-api-${CACHE_VERSION}`;

const urlsToCache = [
  '/',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(STATIC_CACHE).then((cache) => cache.addAll(urlsToCache))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.map((key) => {
      if (![STATIC_CACHE, DYNAMIC_CACHE, API_CACHE].includes(key)) {
        return caches.delete(key);
      }
      return Promise.resolve();
    })))
  );
  self.clients.claim();
});

const offlineResponse = new Response('Offline', {
  status: 503,
  statusText: 'Service Unavailable',
  headers: { 'Content-Type': 'text/plain' },
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  // Ignore non-GET requests (POST, PUT, DELETE, etc.)
  if (event.request.method !== 'GET') {
    return;
  }

  // API calls: Network only (no caching by Service Worker)
  // Browser will handle standard HTTP caching headers if present
  if (url.pathname.startsWith('/api/')) {
    return;
  }

  // SPA navigation: network-first for HTML, cache app shell at "/"
  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request)
        .then((response) => {
          const respClone = response.clone();
          caches.open(DYNAMIC_CACHE).then((cache) => cache.put('/', respClone));
          return response;
        })
        .catch(async () => {
          const cached = await caches.match('/');
          if (cached) return cached;
          return offlineResponse.clone();
        })
    );
    return;
  }

  // Static/assets: cache-first with network update
  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached) return cached;
      return fetch(event.request).then((response) => {
        // Don't cache bad responses type basic means it's a request from our origin
        if (!response || !response.ok || response.type !== 'basic') {
          return response;
        }
        const respClone = response.clone();
        caches.open(DYNAMIC_CACHE).then((cache) => cache.put(event.request, respClone));
        return response;
      }).catch(async () => {
        const fallback = await caches.match('/');
        if (fallback) return fallback;
        return offlineResponse.clone();
      });
    })
  );
});

self.addEventListener('sync', (event) => {
  if (event.tag === 'background-sync') {
    event.waitUntil((async () => {
      // Placeholder for processing offline queue when back online
      return Promise.resolve();
    })());
  }
});
