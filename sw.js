/* تشخيص مشاكل الخرسانة — service worker
   app shell مخزّن للعمل أوفلاين. غيّر رقم CACHE مع كل نشرة عشان التحديث يظهر. */
const CACHE = 'cdx-v0.8.2';
const ASSETS = [
  './',
  'index.html',
  'styles.css',
  'app.js',
  'manifest.webmanifest'
];

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(CACHE)
      .then(function (c) {
        /* كل ملف يتجاب من الشبكة مش من كاش المتصفح، عشان النسخة القديمة ما تتخزنش تحت اسم كاش جديد */
        return Promise.all(ASSETS.map(function (u) {
          var abs = new URL(u, self.registration.scope).href;
          return fetch(new Request(abs, { cache: 'reload' })).then(function (res) {
            if (!res || !res.ok) { throw new Error('asset failed: ' + u); }
            return c.put(abs, res);
          });
        }));
      })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys()
      .then(function (keys) {
        return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
      })
      .then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('message', function (e) {
  if (e.data && e.data.type === 'SKIP_WAITING') { self.skipWaiting(); }
});

self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET') { return; }
  e.respondWith(
    caches.match(e.request).then(function (hit) {
      if (hit) { return hit; }
      return fetch(e.request).then(function (res) {
        var copy = res.clone();
        caches.open(CACHE).then(function (c) { c.put(e.request, copy); });
        return res;
      }).catch(function () {
        return caches.match('index.html');
      });
    })
  );
});
