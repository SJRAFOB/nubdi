/* NUB DI — service worker du site public (application installable).
   - pages et fichiers du site : réseau d'abord, copie locale si pas de connexion ;
   - catalogue (produits.json) : réseau d'abord, pour voir tout de suite les changements ;
   - photos : copie locale d'abord (elles changent rarement), avec une limite de taille.
   L'admin (/admin/) a son propre service worker et n'est pas touché ici.
   Avant chaque mise en ligne : python _outils/version.py (change VERSION et l'adresse des fichiers dans les pages). */
var VERSION = 'nubdi-v34';
var COQUILLE = ['./', 'index.html', 'sac.html', 'a-propos.html', 'livraison-retours.html', 'contact.html', 'faq.html', 'mentions-legales.html', 'confidentialite.html', 'manifest.webmanifest', 'assets/css/style.css',
  'assets/js/config.js', 'assets/js/config-supabase.js', 'assets/js/commun.js', 'assets/js/widgets.js', 'assets/js/outils.js', 'assets/js/panier.js',
  'assets/js/catalogue.js', 'assets/js/produit.js', 'assets/js/langue.js', 'assets/js/langue-en.js', 'assets/data/produits.json', 'assets/img/favicon-48.png', 'assets/img/logo-entete.png', 'assets/img/logo-entete-clair.png', 'assets/img/fond-nd.svg',
  'assets/img/icones/icone-192.png'];
var MAX_PHOTOS = 150;

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(VERSION).then(function (c) { return c.addAll(COQUILLE.map(function (u) { return new Request(u, { cache: 'reload' }); })); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (cles) {
    return Promise.all(cles.filter(function (k) { return k.indexOf('nubdi-') === 0 && k !== VERSION && k !== 'nubdi-photos'; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
/* Cloudflare Pages renvoie /faq.html vers /faq. Un navigateur refuse une réponse « redirigée » pour ouvrir une page :
   on en fait une copie simple, et on retrouve /faq dans la copie de faq.html. */
function simple(r) {
  if (!r || !r.redirected) return r;
  return r.blob().then(function (b) { return new Response(b, { status: r.status, statusText: r.statusText, headers: r.headers }); });
}
function copieLocale(req) {
  var page = req.mode === 'navigate';
  var fichier = /\/assets\/(js|css)\//.test(new URL(req.url).pathname); // commun.js?v=25 : gardé sous le nom commun.js
  return caches.match(req, { ignoreSearch: page || fichier }).then(function (r) {
    if (r || !page) return r;
    return caches.match(new URL(req.url).pathname.replace(/\/$/, '/index') + '.html').then(function (h) { return h || caches.match('index.html'); });
  }).then(simple);
}
function reseauDabord(req) {
  return fetch(req).then(function (r) {
    if (r && r.ok) { var copie = r.clone(); caches.open(VERSION).then(function (c) { c.put(req, copie); }); }
    return r;
  }).catch(function () {
    return copieLocale(req).then(function (r) { return r || Response.error(); });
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
