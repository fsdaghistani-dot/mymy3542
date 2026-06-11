const CACHE_NAME = 'abtkarat-calculator-v50';
const OFFLINE_URL = 'index.html';

const STATIC_ASSETS = [
  'index.html',
  'Stock.html',
  'manifest.json',
  'favicon.svg',
  'assets/logo-mark.svg',
  'assets/logo-full.svg',
  'assets/logo-full-white.svg',
  'assets/css/app-v2.css',
  'assets/css/stock-page.css',
  'assets/css/stock-v2.css',
  'assets/css/print.css',
  'assets/js/v2/engine.js',
  'assets/js/v2/helpers.js',
  'assets/js/v2/store.js',
  'assets/js/v2/app.js',
];

const EXTERNAL_CACHE = 'abtkarat-external-v2';
const EXTERNAL_ORIGINS = [
  'fonts.googleapis.com',
  'fonts.gstatic.com',
  'cdn.jsdelivr.net',
];
const EXTERNAL_ASSETS = [
  'https://fonts.googleapis.com/css2?family=Noto+Kufi+Arabic:wght@400;500;600;700;800;900&family=Tajawal:wght@400;500;700&display=swap',
  'https://cdn.jsdelivr.net/npm/bootstrap-icons@1.11.3/font/bootstrap-icons.css',
];

async function networkFirst(request) {
  try {
    const response = await fetch(request);
    if (response.ok) {
      const cache = await caches.open(CACHE_NAME);
      await cache.put(request, response.clone());
    }
    return response;
  } catch {
    const cached = await caches.match(request) || await caches.match(OFFLINE_URL);
    if (cached) return cached;
    return new Response('غير متاح حالياً', { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
  }
}

async function staleWhileRevalidate(request) {
  /* ignoreSearch: الملفات مخزنة بدون ?v=.. بينما الصفحة تطلبها مع رقم الإصدار */
  const cached = await caches.match(request, { ignoreSearch: true });
  const fetchPromise = fetch(request).then(async (response) => {
    if (response.ok && !response.bodyUsed) {
      try {
        (await caches.open(CACHE_NAME)).put(request, response.clone());
      } catch { /* ignore */ }
    }
    return response;
  }).catch(() => null);
  const result = cached || await fetchPromise;
  return result || new Response('', { status: 503 });
}

async function cacheExternal(request) {
  const cache = await caches.open(EXTERNAL_CACHE);
  const cached = await cache.match(request);
  if (cached) return cached;
  try {
    const response = await fetch(request);
    if (response.ok) {
      cache.put(request, response.clone());
    }
    return response;
  } catch {
    return new Response('', { status: 503 });
  }
}

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      cache.addAll(STATIC_ASSETS).catch((err) => {
        console.warn('[SW] Partial cache failure:', err);
      })
    )
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys.filter((key) => key !== CACHE_NAME && key !== EXTERNAL_CACHE).map((key) => caches.delete(key))
      )
    ).then(() => self.clients.claim()).then(() => {
      self.clients.matchAll({ type: 'window' }).then(clients => {
        clients.forEach(client => client.postMessage({ type: 'SW_UPDATED' }));
      });
    })
  );
});

self.addEventListener('message', (event) => {
  if (event.data?.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) {
    if (EXTERNAL_ORIGINS.includes(url.host) || EXTERNAL_ASSETS.some(asset => url.href.startsWith(asset))) {
      event.respondWith(cacheExternal(event.request));
    }
    return;
  }
  if (event.request.method !== 'GET') return;

  const path = url.pathname;
  const isNavigation = event.request.mode === 'navigate';
  const isHtml = path.endsWith('.html');

  if (isNavigation || isHtml) {
    event.respondWith(networkFirst(event.request));
  } else {
    event.respondWith(staleWhileRevalidate(event.request));
  }
});
