const CACHE_VERSION = 'smart-board-cache-v1';
const APP_SHELL_URLS = [
  './',
  './index.html',
  './manifest.json',
  './icon.svg',
  './pwa-192x192.png',
  './pwa-512x512.png',
  './pwa-maskable-512x512.png',
  './apple-touch-icon.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_VERSION)
      .then((cache) =>
        Promise.allSettled(
          APP_SHELL_URLS.map((url) => cache.add(new Request(url, { cache: 'reload' })))
        )
      )
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_VERSION)
            .map((oldKey) => caches.delete(oldKey))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  const data = event.data;
  if (!data || data.type !== 'CACHE_URLS' || !Array.isArray(data.urls)) return;
  event.waitUntil(
    caches.open(CACHE_VERSION).then(async (cache) => {
      await Promise.allSettled(
        data.urls.map(async (rawUrl) => {
          try {
            const u = new URL(rawUrl, self.location.href);
            if (!isCacheableFontOrAsset(u)) return;
            const existing = await cache.match(u.href, { ignoreVary: true });
            if (!existing) {
              const resp = await fetch(u.href);
              if (resp && (resp.ok || resp.type === 'opaque')) {
                await cache.put(u.href, resp);
              }
            }
          } catch {
            // Ignore individual uncacheable entries
          }
        })
      );
    })
  );
});

function isCacheableFontOrAsset(requestUrl) {
  return (
    requestUrl.origin === self.location.origin ||
    requestUrl.origin === 'https://fonts.googleapis.com' ||
    requestUrl.origin === 'https://fonts.gstatic.com'
  );
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  let url;
  try {
    url = new URL(request.url);
  } catch {
    return;
  }

  if (url.protocol !== 'http:' && url.protocol !== 'https:') return;
  if (!isCacheableFontOrAsset(url)) return;

  // Never intercept Vite HMR / dev websocket-like control endpoints
  if (url.pathname.startsWith('/@vite') || url.pathname.startsWith('/__vite')) {
    return;
  }

  // Navigation requests: network-first with offline fallback to cached app shell
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((networkResponse) => {
          if (networkResponse && networkResponse.ok) {
            const copy = networkResponse.clone();
            caches.open(CACHE_VERSION).then((cache) => cache.put('./index.html', copy));
          }
          return networkResponse;
        })
        .catch(async () => {
          const cache = await caches.open(CACHE_VERSION);
          return (
            (await cache.match('./index.html', { ignoreVary: true })) ||
            (await cache.match('./', { ignoreVary: true })) ||
            new Response('Offline - Smart Drawing & Teaching Board', {
              status: 503,
              headers: { 'Content-Type': 'text/plain' },
            })
          );
        })
    );
    return;
  }

  // Static & runtime assets (JS, CSS, SVG, PNG, fonts): stale-while-revalidate
  event.respondWith(
    caches.open(CACHE_VERSION).then(async (cache) => {
      const cached =
        (await cache.match(request, { ignoreVary: true })) ||
        (await cache.match(request.url, { ignoreVary: true }));
      const networkPromise = fetch(request)
        .then((networkResponse) => {
          if (
            networkResponse &&
            (networkResponse.ok || networkResponse.type === 'opaque')
          ) {
            cache.put(request, networkResponse.clone());
          }
          return networkResponse;
        })
        .catch(() => undefined);

      if (cached) {
        event.waitUntil(networkPromise);
        return cached;
      }

      const fresh = await networkPromise;
      return (
        fresh ||
        new Response('', {
          status: 504,
          statusText: 'Offline asset unavailable',
        })
      );
    })
  );
});
