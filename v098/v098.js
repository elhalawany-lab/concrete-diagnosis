/* MDiRa v0.9.8.1 — a fresh path so no cache can hold an older build.
   Shows the version on screen, and takes a new worker immediately when one shows up. */
(function () {
  'use strict';
  var VER = 'v0.9.8.2';
  function paint() {
    var b = document.getElementById('verBtn');
    if (b && b.textContent !== '\u21bb ' + VER) b.textContent = '\u21bb ' + VER;
  }
  function boot() {
    paint();
    var b = document.getElementById('verBtn');
    if (b && window.MutationObserver) { try { new MutationObserver(paint).observe(b, { childList: true, characterData: true, subtree: true }); } catch (e) {} }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
  window.addEventListener('hashchange', paint);
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js', { scope: './' }).then(function (reg) {
      if (reg.waiting) { reg.waiting.postMessage({ type: 'SKIP_WAITING' }); }
      reg.addEventListener('updatefound', function () {
        var w = reg.installing;
        if (!w) return;
        w.addEventListener('statechange', function () {
          if (w.state === 'installed' && navigator.serviceWorker.controller) { w.postMessage({ type: 'SKIP_WAITING' }); }
        });
      });
    }).catch(function () {});
    var reloaded = false;
    navigator.serviceWorker.addEventListener('controllerchange', function () { if (!reloaded) { reloaded = true; location.reload(); } });
  }
})();

