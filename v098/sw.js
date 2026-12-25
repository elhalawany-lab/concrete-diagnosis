/* MDiRa v0.9.8 — own cache name and prefix; network-first so a new build always wins. */
const CACHE = 'cdx-v098-2';
const PREFIX = 'cdx-v098-';
const ASSETS = ['/concrete-diagnosis/v098/', '/concrete-diagnosis/v098/index.html', '/concrete-diagnosis/v098/v098.js',
  '/concrete-diagnosis/styles.css', '/concrete-diagnosis/app.js', '/concrete-diagnosis/mixora-bridge.js', '/concrete-diagnosis/ai.js', '/concrete-diagnosis/icon.svg'];
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return Promise.all(ASSETS.map(function (u) {
      return fetch(new Request(u, { cache: 'reload' })).then(function (r) { if (r && r.ok) return c.put(u, r); }).catch(function () {});
    }));
  }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k.indexOf(PREFIX) === 0 && k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('message', function (e) { if (e.data && e.data.type === 'SKIP_WAITING') self.skipWaiting(); });
self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET') return;
  e.respondWith(fetch(e.request).then(function (res) {
    if (res && res.ok) { var copy = res.clone(); caches.open(CACHE).then(function (c) { c.put(e.request, copy); }).catch(function () {}); }
    return res;
  }).catch(function () {
    return caches.match(e.request).then(function (hit) { return hit || caches.match('/concrete-diagnosis/v098/index.html'); });
  }));
});
