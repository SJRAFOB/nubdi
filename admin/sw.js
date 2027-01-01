/* NUB DI Admin — service worker : rend l'admin installable et rapide à ouvrir.
   Les fichiers de l'admin passent par le réseau d'abord (toujours la dernière version),
   avec une copie locale en secours. Supabase (base, connexion, photos) n'est jamais mis en cache :
   aucune donnée de la boutique n'est stockée par ce fichier. */
var VERSION = 'nubdi-admin-v9-guide';
var COQUILLE = ['./', 'index.html', 'guide.html', 'admin.css', 'admin.js', 'outils.js', 'calculs.js', 'qr.js', 'manifest.webmanifest',
  '../assets/js/config.js', '../assets/js/config-supabase.js', '../assets/img/icones/admin-192.png', '../assets/img/logo-entete-clair.png'];
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(VERSION).then(function (c) { return c.addAll(COQUILLE); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (k) {
    return Promise.all(k.filter(function (x) { return x.indexOf('nubdi-admin-') === 0 && x !== VERSION; }).map(function (x) { return caches.delete(x); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var req = e.request; if (req.method !== 'GET') return;
  var url = new URL(req.url); if (url.origin !== location.origin) return;
  e.respondWith(fetch(req).then(function (r) {
    if (r && r.ok && COQUILLE.some(function (c) { return new URL(c, self.registration.scope).pathname === url.pathname; })) {
      var copie = r.clone(); caches.open(VERSION).then(function (c) { c.put(req, copie); });
    }
    return r;
  }).catch(function () { return caches.match(req, { ignoreSearch: true }); }));
});
