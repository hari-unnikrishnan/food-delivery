const CACHE_NAME = 'zestcraft-app-v2';
const APP_BASE_PATH = new URL('.', self.location.href).pathname;
const APP_SHELL = [
  APP_BASE_PATH,
  `${APP_BASE_PATH}manifest.webmanifest`,
  `${APP_BASE_PATH}icons/icon-192.png`,
  `${APP_BASE_PATH}icons/icon-512.png`,
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((key) => key.startsWith('zestcraft-app-') && key !== CACHE_NAME)
          .map((key) => caches.delete(key)),
      ))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/ws/')) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const copy = response.clone();
          return caches.open(CACHE_NAME)
            .then((cache) => cache.put(APP_BASE_PATH, copy))
            .then(() => response);
        })
        .catch(async () => (await caches.match(request)) || caches.match(APP_BASE_PATH)),
    );
    return;
  }

  if (url.pathname.startsWith(`${APP_BASE_PATH}assets/`) || request.destination === 'image' || request.destination === 'font') {
    event.respondWith(
      caches.match(request).then((cached) => cached || fetch(request).then((response) => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
        }
        return response;
      })),
    );
  }
});
