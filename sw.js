/* Service Worker — РК Калькулятор 2.0
 * cache-first, версионированный кэш, офлайн-работа после первого открытия.
 */
const CACHE_VERSION = 'rk-calc2-v2.0.0';
const ASSETS = [
  './',
  './index.html',
  './style.css',
  './app.js',
  './manifest.json',
  './apparats.json'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_VERSION)
      .then((cache) => cache.addAll(ASSETS))
      .then(() => self.skipWaiting())
      .catch((err) => console.warn('[SW] install failed:', err))
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((k) => k !== CACHE_VERSION).map((k) => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  if (!req.url.startsWith('http')) return;

  event.respondWith(
    caches.match(req).then((cached) => {
      if (cached) {
        // Фоновое обновление JSON для актуализации базы
        if (req.url.endsWith('.json')) {
          event.waitUntil(
            fetch(req)
              .then((resp) => {
                if (resp && resp.status === 200) {
                  return caches.open(CACHE_VERSION).then((c) => c.put(req, resp.clone()));
                }
              })
              .catch(() => { /* offline — кэш остаётся */ })
          );
        }
        return cached;
      }

      return fetch(req)
        .then((resp) => {
          if (resp && resp.status === 200 && resp.type === 'basic') {
            const clone = resp.clone();
            caches.open(CACHE_VERSION).then((c) => c.put(req, clone));
          }
          return resp;
        })
        .catch(() => {
          if (req.mode === 'navigate') return caches.match('./index.html');
          return new Response('Офлайн', { status: 503, statusText: 'Offline' });
        });
    })
  );
});

self.addEventListener('message', (event) => {
  if (event.data === 'SKIP_WAITING') self.skipWaiting();
});
