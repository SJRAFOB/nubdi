/* NUB DI — page d'un sac (sac.html?modele=…&couleur=…) : tout est construit depuis les données.
   Choix de la couleur, galerie, ajout au panier, titre, description et données structurées pour Google. */
(function () {
  'use strict';
  var N = window.NUBDI, C = window.NUBDI_CONFIG;
  var TEXTE_COMMANDE = 'Choisissez votre couleur, puis contactez NUB DI sur WhatsApp pour confirmer la disponibilité, les modalités de paiement et la livraison.';

  function el(t, c, txt) { var e = document.createElement(t); if (c) e.className = c; if (txt != null) e.textContent = txt; return e; }
  function meta(sel, attr, val) { var m = document.head.querySelector(sel); if (m) m.setAttribute(attr, val); }
  function titreNom(n) { return n.charAt(0) + n.slice(1).toLowerCase(); }

  N.quandPret(function (cat) {
    var page = document.querySelector('[data-page-sac]'); if (!page) return;
    var q = new URLSearchParams(location.search), id = q.get('modele'), s = id && N.sac(id);
    var site = (C.site || '').replace(/\/?$/, '/');
    if (!s) {
      document.title = 'Sac introuvable | NUB DI';
      meta('meta[name="robots"]', 'content', 'noindex');
      page.replaceChildren();
      var box = el('div', 'introuvable'); box.append(el('h1', null, 'Ce sac n’existe pas ou n’est plus en ligne'));
      var a = el('a', 'bouton', 'Voir toute la collection'); a.href = (window.NUBDI_RACINE || '') + 'index.html#collection';
      box.append(a); page.append(box); document.querySelector('.barre-mobile').hidden = true; return;
    }
    var choix = 0, photo = 0;
    s.variantes.forEach(function (v, i) { if (v.slug === q.get('couleur')) choix = i; });
    var $ = function (sel) { return page.querySelector(sel); };
    var nom = titreNom(s.nom), url = site + 'sac?modele=' + encodeURIComponent(s.id);

    /* En-tête de page : titre, description, partage, référencement */
    var premiere = (s.variantes[0].description || '').split(/(?<=[.!?])\s/)[0];
    var desc = nom + ', sac à main NUB DI à ' + N.argent(s.prix) + '. ' + premiere + ' Couleurs : ' + s.variantes.map(function (v) { return v.nom; }).join(', ') + '.';
    if (desc.length > 158) desc = desc.slice(0, 158).replace(/\s+\S*$/, '').replace(/[,;:]$/, '') + '…';
    document.title = nom + ' — Sac à main ' + N.argent(s.prix) + ' | NUB DI';
    meta('meta[name="description"]', 'content', desc);
    meta('link[rel="canonical"]', 'href', url);
    meta('meta[property="og:title"]', 'content', document.title);
    meta('meta[property="og:description"]', 'content', desc);
    meta('meta[property="og:url"]', 'content', url);
    meta('meta[property="og:image"]', 'content', site + 'assets/img/og/' + s.id + '.jpg');
    var absolu = function (f) { var u = N.img(f); return /^https?:/.test(u) ? u : site + u.replace(/^(\.\.\/)+/, ''); };
    var ld = el('script'); ld.type = 'application/ld+json';
    ld.textContent = JSON.stringify([
      { '@context': 'https://schema.org', '@type': 'ProductGroup', name: nom, productGroupID: s.id, description: s.variantes[0].description, url: url,
        brand: { '@type': 'Brand', name: 'NUB DI' }, variesBy: ['https://schema.org/color'],
        image: s.variantes[0].images.map(function (im) { return absolu(im.f); }),
        hasVariant: s.variantes.map(function (v) {
          return { '@type': 'Product', name: nom + ' — ' + v.nom, sku: s.id + '-' + v.slug, color: v.nom, description: v.description,
            image: v.images[0] ? absolu(v.images[0].f) : undefined,
            offers: { '@type': 'Offer', url: url + '&couleur=' + v.slug, price: s.prix, priceCurrency: 'XOF',
              availability: N.epuise(s, v.nom) ? 'https://schema.org/OutOfStock' : 'https://schema.org/InStock' } };
        }) },
      { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Accueil', item: site },
        { '@type': 'ListItem', position: 2, name: 'La collection', item: site + '#collection' },
        { '@type': 'ListItem', position: 3, name: nom, item: url }] }]);
    document.head.append(ld);
    try { if (typeof window.fbq === 'function') window.fbq('track', 'ViewContent', { content_type: 'product_group', content_ids: [s.id], value: s.prix, currency: 'XOF' }); } catch (e) {}

    /* Textes fixes du sac */
    $('[data-fil-nom]').textContent = nom;
    $('#accroche').textContent = s.accroche || '';
    $('#nom-sac').textContent = s.nom;
    var bdg = $('#badge-sac'); if (bdg) { var tousEpuises = s.variantes.every(function (v) { return N.epuise(s, v.nom); }); bdg.textContent = tousEpuises ? 'Épuisé' : (s.badge || ''); bdg.hidden = !bdg.textContent; }
    $('#prix').textContent = N.argent(s.prix);
    $('#texte-commande').prepend(TEXTE_COMMANDE + ' ');
    var nuancier = $('.nuancier'); nuancier.replaceChildren();
    s.variantes.forEach(function (v, i) {
      var b = el('button', 'nuance'); b.type = 'button'; b.style.background = N.pastille(v.couleur);
      b.title = v.nom; b.setAttribute('aria-label', v.nom + (N.epuise(s, v.nom) ? ' (épuisé)' : ''));
      b.addEventListener('click', function () { choisir(i, true); }); nuancier.append(b);
    });
    var hero = $('#photo-principale'), minis = $('#miniatures'), ajouter = $('#ajouter'), direct = $('#commande-directe');
    var barre = document.querySelector('.barre-mobile');
    barre.querySelector('.bm-nom').textContent = s.nom; barre.querySelector('.bm-prix').textContent = N.argent(s.prix);

    function montrerPhoto(n) {
      var v = s.variantes[choix], im = v.images[n]; photo = n;
      if (!im) { hero.removeAttribute('src'); hero.alt = s.nom + ' — ' + v.nom; return; }
      hero.src = N.img(im.f); hero.width = im.w || 1200; hero.height = im.h || 1200;
      hero.alt = s.nom + ' — ' + v.nom + (im.alt ? ', ' + im.alt : '');
      minis.querySelectorAll('button').forEach(function (b, i) { b.setAttribute('aria-current', String(i === n)); });
      $('#compteur-photo').textContent = 'Photo ' + (n + 1) + ' sur ' + v.images.length;
    }
    function choisir(i, maj) {
      choix = i; var v = s.variantes[i], epuise = N.epuise(s, v.nom);
      $('#nom-couleur').textContent = v.nom + (epuise ? ' (épuisé)' : '');
      $('#description').textContent = v.description || '';
      var inc = $('#inclus'); inc.textContent = v.inclus || ''; inc.hidden = !v.inclus;
      var cont = $('#contenance'), txt = (s.contenance || '').trim(); cont.querySelector('span').textContent = txt; cont.hidden = !txt;
      page.querySelectorAll('.nuance').forEach(function (b, j) { b.setAttribute('aria-pressed', String(i === j)); });
      var dl = $('#dimensions'); dl.replaceChildren();
      (v.details || []).forEach(function (d, k) {
        var det = el('details'), ul = el('ul'); if (k === 0) det.open = true; det.append(el('summary', null, d.titre));
        (d.lignes || []).forEach(function (l) { ul.append(el('li', null, l)); }); det.append(ul); dl.append(det);
      });
      minis.replaceChildren();
      v.images.forEach(function (im, n) {
        var b = el('button'); b.type = 'button'; b.setAttribute('aria-label', 'Voir ' + s.nom + ' : ' + (im.alt || 'photo ' + (n + 1)));
        var img = el('img'); img.src = N.img(im.f, true); img.alt = ''; img.width = 68; img.height = 68; img.loading = 'lazy'; img.decoding = 'async';
        b.append(img); b.addEventListener('click', function () { montrerPhoto(n); }); minis.append(b);
      });
      var plusieurs = v.images.length > 1;
      page.querySelectorAll('.galerie-fleche').forEach(function (b) { b.hidden = !plusieurs; });
      montrerPhoto(0);
      ajouter.textContent = epuise ? 'Épuisé' : 'Ajouter au panier'; ajouter.disabled = epuise;
      barre.querySelector('button').disabled = epuise;
      direct.href = N.wa(N.messageWa(s, v)); direct.hidden = epuise;
      barre.querySelector('.bm-couleur').textContent = v.nom;
      window.dispatchEvent(new CustomEvent('nubdi-couleur', { detail: { sac: s, variante: v } })); // taille et « Prévenez-moi » (outils.js)
      if (maj) history.replaceState(null, '', location.pathname + '?modele=' + encodeURIComponent(s.id) + '&couleur=' + encodeURIComponent(v.slug));
    }
    $('.galerie-fleche.prec').addEventListener('click', function () { var n = s.variantes[choix].images.length; if (n) montrerPhoto((photo - 1 + n) % n); });
    $('.galerie-fleche.suiv').addEventListener('click', function () { var n = s.variantes[choix].images.length; if (n) montrerPhoto((photo + 1) % n); });
    var x0 = null; // balayage tactile sur la grande photo
    hero.addEventListener('touchstart', function (e) { x0 = e.touches[0].clientX; }, { passive: true });
    hero.addEventListener('touchend', function (e) {
      if (x0 === null) return; var dx = e.changedTouches[0].clientX - x0, n = s.variantes[choix].images.length; x0 = null;
      if (n && Math.abs(dx) > 40) montrerPhoto((photo + (dx < 0 ? 1 : -1) + n) % n);
    });
    /* ---- Zoom plein écran : photo en grand, toucher pour zoomer, glisser pour passer à la suivante ---- */
    var zoom = document.getElementById('zoom'), zImg = document.getElementById('zoom-img'), zScene = document.getElementById('zoom-scene'), zDernier = null;
    function zoomPhoto(n) {
      var v = s.variantes[choix], im = v.images[n]; if (!im) return; photo = n;
      zScene.classList.remove('agrandie'); zScene.scrollTo(0, 0);
      zImg.src = N.img(im.f); zImg.width = im.w || 1200; zImg.height = im.h || 1200; zImg.alt = hero.alt;
      document.getElementById('zoom-compteur').textContent = (n + 1) + ' / ' + v.images.length;
      zoom.querySelectorAll('.zoom-fleche').forEach(function (b) { b.hidden = v.images.length < 2; });
      montrerPhoto(n);
    }
    function ouvrirZoom() {
      if (!zoom || typeof zoom.showModal !== 'function' || !s.variantes[choix].images.length) return;
      zDernier = document.activeElement; zoomPhoto(photo); zoom.showModal(); document.documentElement.classList.add('zoom-ouvert');
      zoom.querySelector('.zoom-fermer').focus();
    }
    if (zoom && typeof zoom.showModal === 'function') {
      hero.style.cursor = 'zoom-in';
      hero.addEventListener('click', ouvrirZoom);
      $('#agrandir').addEventListener('click', ouvrirZoom);
      zoom.querySelector('.zoom-fermer').addEventListener('click', function () { zoom.close(); });
      zoom.addEventListener('close', function () { document.documentElement.classList.remove('zoom-ouvert'); if (zDernier && zDernier.focus) zDernier.focus(); });
      var pas = function (d) { var n = s.variantes[choix].images.length; if (n) zoomPhoto((photo + d + n) % n); };
      zoom.querySelector('.zoom-fleche.prec').addEventListener('click', function () { pas(-1); });
      zoom.querySelector('.zoom-fleche.suiv').addEventListener('click', function () { pas(1); });
      zoom.addEventListener('keydown', function (e) { if (e.key === 'ArrowLeft') pas(-1); if (e.key === 'ArrowRight') pas(1); });
      zImg.addEventListener('click', function (e) {
        var r = zImg.getBoundingClientRect(), fx = (e.clientX - r.left) / r.width, fy = (e.clientY - r.top) / r.height;
        var grand = zScene.classList.toggle('agrandie');
        if (grand) requestAnimationFrame(function () { zScene.scrollTo(fx * zScene.scrollWidth - zScene.clientWidth / 2, fy * zScene.scrollHeight - zScene.clientHeight / 2); });
      });
      var zx = null;
      zScene.addEventListener('touchstart', function (e) { zx = zScene.classList.contains('agrandie') || e.touches.length > 1 ? null : e.touches[0].clientX; }, { passive: true });
      zScene.addEventListener('touchend', function (e) { if (zx === null) return; var dx = e.changedTouches[0].clientX - zx; zx = null; if (Math.abs(dx) > 50) pas(dx < 0 ? 1 : -1); });
    } else { var ag = $('#agrandir'); if (ag) ag.hidden = true; }

    function ajouterAuPanier() { N.panier.ajouter(s.id, s.variantes[choix].nom, 1); }
    ajouter.addEventListener('click', ajouterAuPanier);
    barre.querySelector('button').addEventListener('click', ajouterAuPanier);
    if ('IntersectionObserver' in window) new IntersectionObserver(function (e) { barre.classList.toggle('visible', !e[0].isIntersecting); }).observe(ajouter);

    /* Suggestions : les 4 sacs suivants de la collection */
    var tous = cat.sacs, k = tous.indexOf(s), sug = $('#suggestions'); sug.replaceChildren();
    for (var j = 1; j <= Math.min(4, tous.length - 1); j++) sug.append(N.carte(tous[(k + j) % tous.length], 9, 'h3'));
    choisir(choix, false);
    page.removeAttribute('aria-busy');
  });
})();
