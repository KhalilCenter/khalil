/* Service Worker - مركز الخليل الطبي
   يخزن الملفات الأساسية للعمل بدون إنترنت + يجعل التطبيق قابلاً للتثبيت على أندرويد */
const CACHE_NAME = 'elkhalil-medical-v2';

const APP_SHELL = [
  './',
  './index.html',
  './Lab.html',
  './manifest.json',
  './picture.png',
  './icon-192.png',
  './icon-512.png',
  './icon-maskable-512.png',
  './image.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting())
      .catch(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;

  // فقط طلبات GET
  if (req.method !== 'GET') return;

  const url = new URL(req.url);

  // الصفحات: جرب الشبكة أولاً ثم الكاش (حتى يحصل المستخدم على آخر تحديث دائماً)
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
          return res;
        })
        .catch(() => caches.match(req).then((r) => r || caches.match('./index.html')))
    );
    return;
  }

  // الملفات الثابتة من نفس الموقع: الكاش أولاً ثم الشبكة
  if (url.origin === self.location.origin) {
    event.respondWith(
      caches.match(req).then((cached) => {
        if (cached) return cached;
        return fetch(req).then((res) => {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
          return res;
        });
      })
    );
    return;
  }

  // الموارد الخارجية (خطوط / أيقونات): شبكة مع تخزين مؤقت
  event.respondWith(
    fetch(req)
      .then((res) => {
        const copy = res.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
        return res;
      })
      .catch(() => caches.match(req))
  );
});
