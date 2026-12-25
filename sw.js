/* تشخيص مشاكل الخرسانة — service worker
   الشبكة الأول للطلبات المحلية: أي نشر جديد بيوصل لوحده من غير ما حد يقفل ويفتح،
   والكاش بيفضل للعمل أوفلاين. غيّر رقم CACHE مع كل نشرة. */
const CACHE = 'cdx-v0.10.0';
const PREFIX = 'cdx-'; // بيمسح كاشاته هو بس — مش كاش تطبيقات تانية على نفس الدومين
const ASSETS = [
  'mixora-bridge.js',
  './',
  'index.html',
  'styles.css',
  'app.js',
  'manifest.webmanifest',
  'icon-192.png',
  'icon-512.png',
  'icon-512-maskable.png'
];

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(CACHE)
      .then(function (c) {
        /* كل ملف يتجاب من الشبكة مش من كاش المتصفح، عشان النسخة القديمة ما تتخزنش تحت اسم كاش جديد.
           ملف واحد فشل مش بيوقف التثبيت — الشبكة الأول بتغطي الحالة العادية. */
        return Promise.all(ASSETS.map(function (u) {
          var abs = new URL(u, self.registration.scope).href;
          return fetch(new Request(abs, { cache: 'reload' })).then(function (res) {
            if (!res || !res.ok) { throw new Error('asset failed: ' + u); }
            return c.put(abs, res);
          }).catch(function () { /* نكمل بالباقي */ });
        }));
      })
      /* SW جديد ياخد التحكم على طول بدل ما يستنى قفل كل التابات */
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys()
      .then(function (keys) {
        return Promise.all(keys.filter(function (k) { return k.indexOf(PREFIX) === 0 && k !== CACHE; }).map(function (k) { return caches.delete(k); }));
      })
      .then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('message', function (e) {
  if (e.data && e.data.type === 'SKIP_WAITING') { self.skipWaiting(); }
});

self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET') { return; }
  var url;
  try { url = new URL(e.request.url); } catch (err) { return; }
  if (url.origin !== self.location.origin) { return; } // طلبات دومين تاني: سيب المتصفح يتصرف
  e.respondWith(
    fetch(e.request).then(function (res) {
      if (res && res.ok) {
        var copy = res.clone();
        caches.open(CACHE).then(function (c) { c.put(e.request, copy); }).catch(function () {});
      }
      return res;
    }).catch(function () {
      /* أوفلاين: من الكاش، وأي تنقّل بيرجع لـindex.html */
      return caches.match(e.request).then(function (hit) {
        if (hit) { return hit; }
        return caches.match(new URL('index.html', self.registration.scope).href).then(function (r) {
          return r || new Response('<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>MDiRa</title><body style="font-family:system-ui,sans-serif;padding:24px;line-height:1.7"><h3>مفيش اتصال</h3><p>افتح التطبيق مرة والنت شغال عشان ملفاته تتخزن.</p></body></html>', { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
        });
      });
    })
  );
});
