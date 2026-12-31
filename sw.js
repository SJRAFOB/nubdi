/* NUB DI — service worker du site public (application installable).
   - pages et fichiers du site : réseau d'abord, copie locale si pas de connexion ;
   - catalogue (produits.json) : réseau d'abord, pour voir tout de suite les changements ;
   - photos : copie locale d'abord (elles changent rarement), avec une limite de taille.
   L'admin (/admin/) a son propre service worker et n'est pas touché ici.
   Changer VERSION après une mise à jour importante des fichiers du site. */
var VERSION = 'nubdi-v21';
var COQUILLE = ['./', 'index.html', 'sac.html', 'a-propos.html', 'livraison-retours.html', 'contact.html', 'faq.html', 'mentions-legales.html', 'confidentialite.html', 'manifest.webmanifest', 'assets/css/style.css',
  'assets/js/config.js', 'assets/js/config-supabase.js', 'assets/js/commun.js', 'assets/js/panier.js',
  'assets/js/catalogue.js', 'assets/js/produit.js', 'assets/js/langue.js', 'assets/js/langue-en.js', 'assets/data/produits.json', 'assets/img/favicon-48.png', 'assets/img/logo-entete.png',
  'assets/img/icones/icone-192.png'];
var MAX_PHOTOS = 150;

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(VERSION).then(function (c) { return c.addAll(COQUILLE); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (cles) {
    return Promise.all(cles.filter(function (k) { return k.indexOf('nubdi-') === 0 && k !== VERSION && k !== 'nubdi-photos'; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
function reseauDabord(req) {
  return fetch(req).then(function (r) {
    if (r && r.ok) { var copie = r.clone(); caches.open(VERSION).then(function (c) { c.put(req, copie); }); }
    return r;
  }).catch(function () {
    return caches.match(req, { ignoreSearch: req.mode === 'navigate' }).then(function (r) { return r || caches.match('index.html'); });
  });
}
function photo(req) {
  return caches.open('nubdi-photos').then(function (c) {
    return c.match(req).then(function (r) {
      return r || fetch(req).then(function (rep) {
        if (rep && (rep.ok || rep.type === 'opaque')) {
          c.put(req, rep.clone());
          c.keys().then(function (k) { if (k.length > MAX_PHOTOS) c.delete(k[0]); });
        }
        return rep;
      });
    });
  });
}
self.addEventListener('fetch', function (e) {
  var req = e.request; if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.pathname.indexOf('/admin/') !== -1) return;
  if (url.hostname === 'res.cloudinary.com') { e.respondWith(photo(req)); return; }
  /* Photos de Supabase Storage : en cache comme les autres photos. La base Supabase elle-même n'est jamais mise en cache. */
  if (/\.supabase\.co$/.test(url.hostname) && url.pathname.indexOf('/storage/v1/object/public/') === 0) { e.respondWith(photo(req)); return; }
  if (url.origin !== location.origin) return; // Supabase, Facebook, WhatsApp : jamais en cache
  if (url.pathname.indexOf('/assets/img/') !== -1) { e.respondWith(photo(req)); return; }
  e.respondWith(reseauDabord(req));
});
