const CACHE_NAME = 'futsal-app-icon-v1';

self.addEventListener('install', (event) => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  let url;
  try {
    url = new URL(event.request.url);
  } catch {
    return;
  }
  if (url.origin !== self.location.origin) return;

  // Intercept requests to /manifest.json to serve customized manifest
  if (url.pathname === '/manifest.json') {
    event.respondWith(
      caches.open(CACHE_NAME).then(async (cache) => {
        const cachedManifest = await cache.match('/manifest.json');
        if (cachedManifest) {
          return cachedManifest;
        }
        return fetch(event.request).catch(() => new Response('', { status: 404 }));
      })
    );
    return;
  }

  // Intercept requests to /icon.png or /apple-touch-icon.png to serve customized app icon
  if (url.pathname === '/icon.png' || url.pathname === '/apple-touch-icon.png') {
    event.respondWith(
      caches.open(CACHE_NAME).then(async (cache) => {
        const cachedIcon = await cache.match(url.pathname);
        if (cachedIcon) {
          return cachedIcon;
        }
        return fetch(event.request).catch(() => new Response('', { status: 404 }));
      })
    );
    return;
  }
});
