/* NUB DI — accueil : grille construite depuis les données, filtres prix / couleur, tri,
   et redirection des anciens liens du site d'une seule page (#petalia, #solea-tropical…) */
(function () {
  'use strict';
  var N = window.NUBDI, C = window.NUBDI_CONFIG;

  N.quandPret(function (cat) {
    var sacs = cat.sacs;
    // Anciens liens partagés : on redirige vers la page du sac
    var h = decodeURIComponent(location.hash.replace('#', ''));
    if (h) for (var i = 0; i < sacs.length; i++) {
      var s0 = sacs[i];
      if (h === s0.id) { location.replace(N.lienSac(s0.id)); return; }
      if (h.indexOf(s0.id + '-') === 0) { var v0 = N.variante(s0, h.slice(s0.id.length + 1)); location.replace(N.lienSac(s0.id, v0 ? v0.slug : null)); return; }
    }

    var grille = document.getElementById('grille'); if (!grille) return;
    grille.replaceChildren();
    sacs.forEach(function (s, i) { grille.append(N.carte(s, i, 'h2')); }); grille.removeAttribute('aria-busy');
    var cartes = Array.prototype.slice.call(grille.querySelectorAll('.carte'));

    /* ---- Vitrine : le cercle montre les sacs de la couleur choisie, ou de toute la collection ---- */
    var MAX_VITRINE = 6;
    // Sacs d'une famille de couleur, avec la variante à montrer : d'abord les sacs unis dans cette couleur, puis les bicolores
    function sacsDeCouleur(f) {
      return sacs.map(function (s) {
        var uni = s.variantes.filter(function (v) { return (v.familles || []).length === 1 && v.familles[0] === f; })[0];
        return { s: s, uni: !!uni, v: uni || s.variantes.filter(function (v) { return (v.familles || []).indexOf(f) !== -1; })[0] };
      }).filter(function (x) { return x.v && x.v.images[0]; }).sort(function (a, b) { return b.uni - a.uni; });
    }
    var vitrine = (function () {
      var scene = document.querySelector('[data-vitrine]'); if (!scene) return { montrer: function () {} };
      var zone = scene.querySelector('.vitrine-diapos'), points = scene.querySelector('.vitrine-points'), pause = scene.querySelector('.vitrine-pause');
      // Sans couleur choisie : départ au hasard à chaque visite, puis les sacs suivants de la collection
      var tous = sacs.filter(function (s) { return s.variantes[0] && s.variantes[0].images[0]; }).map(function (s) { return { s: s, v: s.variantes[0] }; });
      var depart = Math.floor(Math.random() * tous.length); tous = tous.slice(depart).concat(tous.slice(0, depart));
      if (!tous.length) { scene.hidden = true; return { montrer: function () {} }; }
      var calme = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      var diapos = [], dots = [], actuelle = 0, minuteur = null, enPause = calme, affichee;
      function construire(liste) {
        zone.replaceChildren(); points.replaceChildren(); diapos = []; dots = []; actuelle = 0;
        liste.slice(0, MAX_VITRINE).forEach(function (x, k) {
          var s = x.s, v = x.v, im = v.images[0];
          var d = document.createElement('a'); d.className = 'vitrine-diapo'; d.href = N.lienSac(s.id, v.slug);
          d.setAttribute('aria-hidden', k ? 'true' : 'false'); if (k) d.tabIndex = -1;
          var cadre = document.createElement('div'); cadre.className = 'vitrine-cadre';
          var img = document.createElement('img'); img.decoding = 'async'; img.loading = k ? 'lazy' : 'eager'; if (!k) img.setAttribute('fetchpriority', 'high');
          img.src = N.img(im.f, false); img.width = im.mw || 1200; img.height = im.mh || 1200;
          img.alt = s.nom + ' — ' + v.nom;
          cadre.append(img);
          var leg = document.createElement('p'); leg.className = 'vitrine-legende';
          var nom = document.createElement('span'); nom.className = 'vitrine-nom'; nom.textContent = s.nom;
          var px = document.createElement('span'); px.className = 'vitrine-prix'; px.textContent = N.argent(s.prix);
          leg.append(nom, px); d.append(cadre, leg); zone.append(d); diapos.push(d);
          var b = document.createElement('button'); b.type = 'button'; b.className = 'vitrine-point';
          b.setAttribute('aria-label', 'Afficher ' + s.nom); b.setAttribute('aria-pressed', String(!k));
          b.addEventListener('click', function () { aller(k); relancer(); }); points.append(b); dots.push(b);
        });
        diapos[0].classList.add('active');
        scene.querySelector('.vitrine-commandes').style.visibility = diapos.length < 2 ? 'hidden' : ''; // garde la place : la page ne saute pas
        relancer();
      }
      function aller(k) {
        diapos[actuelle].classList.remove('active'); diapos[actuelle].setAttribute('aria-hidden', 'true'); diapos[actuelle].tabIndex = -1;
        dots[actuelle].setAttribute('aria-pressed', 'false');
        actuelle = (k + diapos.length) % diapos.length;
        diapos[actuelle].classList.add('active'); diapos[actuelle].setAttribute('aria-hidden', 'false'); diapos[actuelle].removeAttribute('tabindex');
        dots[actuelle].setAttribute('aria-pressed', 'true');
      }
      function relancer() { clearInterval(minuteur); if (!enPause && diapos.length > 1) minuteur = setInterval(function () { aller(actuelle + 1); }, 5000); }
      function majPause() { pause.setAttribute('aria-pressed', String(enPause)); pause.setAttribute('aria-label', enPause ? 'Relancer le défilement' : 'Mettre le défilement en pause'); scene.classList.toggle('en-pause', enPause); relancer(); }
      pause.addEventListener('click', function () { enPause = !enPause; majPause(); });
      // Pause au survol et au clavier, pour lire tranquillement
      scene.addEventListener('mouseenter', function () { clearInterval(minuteur); });
      scene.addEventListener('mouseleave', relancer);
      scene.addEventListener('focusin', function () { clearInterval(minuteur); });
      scene.addEventListener('focusout', relancer);
      // Balayage sur téléphone
      var x0 = null;
      zone.addEventListener('touchstart', function (e) { x0 = e.touches[0].clientX; }, { passive: true });
      zone.addEventListener('touchend', function (e) { if (x0 === null) return; var dx = e.changedTouches[0].clientX - x0; if (Math.abs(dx) > 40) { aller(actuelle + (dx < 0 ? 1 : -1)); relancer(); } x0 = null; });
      majPause();
      return { montrer: function (famille) { // '' = toute la collection
        if (famille === affichee) return;
        var l = famille ? sacsDeCouleur(famille) : tous;
        affichee = famille; construire(l.length ? l : tous);
      } };
    })();

    /* ---- Nouveautés : étiquette « Nouveau », du plus récent au plus ancien (6 au plus) ---- */
    (function nouveautes() {
      var zone = document.querySelector('[data-nouveautes]'); if (!zone) return;
      var l = sacs.filter(function (s) { return s.badge === 'Nouveau'; })
        .sort(function (a, b) { return String(b.ajouteLe || '').localeCompare(String(a.ajouteLe || '')) || (a.ordre || 0) - (b.ordre || 0); }).slice(0, 6);
      zone.replaceChildren();
      l.forEach(function (s, k) { zone.append(N.carte(s, 20 + k, 'h3')); });
      /* Si tous les sacs visibles sont « Nouveau », la section répéterait la collection : on la cache. */
      var tousNouveaux = sacs.length > 0 && sacs.every(function (s) { return s.badge === 'Nouveau'; });
      document.getElementById('nouveautes').hidden = !l.length || tousNouveaux;
    })();

    /* ---- Avis clientes (seulement visibles et avec accord, filtrés au chargement) ---- */
    (function avis() {
      var zone = document.querySelector('[data-avis]'); if (!zone) return;
      var l = (cat.avis || []).slice(0, 6);
      zone.replaceChildren();
      l.forEach(function (a) {
        var li = document.createElement('li'); li.className = 'avis' + (a.photo ? ' avec-photo' : '');
        var fig = document.createElement('figure');
        if (a.photo && a.photo.f) {
          var im = document.createElement('img'); im.src = N.img(a.photo.f); im.alt = 'Photo de ' + a.prenom + ' avec son sac NUB DI';
          im.width = a.photo.w || 600; im.height = a.photo.h || 600; im.loading = 'lazy'; im.decoding = 'async'; im.className = 'avis-photo';
          fig.append(im);
        }
        var bq = document.createElement('blockquote'), p = document.createElement('p'); p.textContent = a.texte; bq.append(p); fig.append(bq);
        var cap = document.createElement('figcaption'), nom = document.createElement('strong'); nom.textContent = a.prenom; cap.append(nom);
        if (a.commune) cap.append(document.createTextNode(', ' + a.commune));
        var s = a.sac && N.sac(a.sac);
        if (s) { var lien = document.createElement('a'); lien.href = N.lienSac(s.id); lien.textContent = 'Sac ' + s.nom.charAt(0) + s.nom.slice(1).toLowerCase(); cap.append(document.createElement('br'), lien); }
        fig.append(cap); li.append(fig); zone.append(li);
      });
      document.getElementById('avis').hidden = !l.length;
    })();

    /* ---- Apparition douce des cartes au défilement (désactivée si « réduire les animations ») ---- */
    if ('IntersectionObserver' in window && !(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)) {
      document.documentElement.classList.add('anime');
      var obs = new IntersectionObserver(function (entrees) {
        entrees.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('visible'); obs.unobserve(e.target); } });
      }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
      document.querySelectorAll('.grille .carte').forEach(function (c) { obs.observe(c); });
    }

    // Puces de filtre : prix présents et familles de couleur présentes, avec leur nombre de sacs
    var prixs = sacs.map(function (s) { return s.prix; }).filter(function (p, i, l) { return l.indexOf(p) === i; }).sort(function (a, b) { return a - b; });
    var familles = (C.familles || []).filter(function (f) { return sacs.some(function (s) { return s.variantes.some(function (v) { return (v.familles || []).indexOf(f) !== -1; }); }); });
    function puce(attr, val, texte, couleur, nb) {
      var b = document.createElement('button'); b.type = 'button'; b.className = 'puce'; b.setAttribute(attr, val); b.setAttribute('aria-pressed', 'false');
      if (couleur) { var p = document.createElement('span'); p.className = 'pastille'; p.style.background = couleur; p.setAttribute('aria-hidden', 'true'); b.append(p); }
      b.append(document.createTextNode(texte));
      if (nb) { var sm = document.createElement('small'); sm.textContent = ' (' + nb + ')'; b.append(sm); }
      return b;
    }
    function couleurFamille(f) {
      if ((C.teintes || {})[f]) return N.pastille(C.teintes[f]);
      for (var i = 0; i < sacs.length; i++) for (var j = 0; j < sacs[i].variantes.length; j++) { var v = sacs[i].variantes[j]; if (v.familles && v.familles.length === 1 && v.familles[0] === f) return N.pastille(v.couleur); }
      return '#ccc';
    }
    var zp = document.querySelector('[data-puces-prix]'), zc = document.querySelector('[data-puces-couleur]');
    zp.replaceChildren(); zc.replaceChildren();
    prixs.forEach(function (p) { zp.append(puce('data-filtre-prix', p, N.argent(p))); });
    familles.forEach(function (f) {
      var nb = sacs.filter(function (s) { return s.variantes.some(function (v) { return (v.familles || []).indexOf(f) !== -1; }); }).length;
      zc.append(puce('data-filtre-couleur', f, f, couleurFamille(f), nb));
    });

    /* Pastilles sous le cercle : une seule couleur à la fois, un 2e appui l'enlève. Même filtre que le panneau « Filtrer ». */
    var zoneCouleurs = document.querySelector('[data-vitrine-couleurs]'), voirSacs = document.querySelector('[data-vitrine-voir]'), teintes = [];
    if (zoneCouleurs) familles.forEach(function (f) {
      var b = document.createElement('button'); b.type = 'button'; b.className = 'vitrine-couleur'; b.setAttribute('data-famille', f);
      var r = document.createElement('span'); r.className = 'rond'; r.style.background = couleurFamille(f); r.setAttribute('aria-hidden', 'true');
      var t = document.createElement('span'); t.textContent = f;
      b.append(r, t);
      b.addEventListener('click', function () { etat.couleurs = etat.couleurs.length === 1 && etat.couleurs[0] === f ? [] : [f]; appliquer(true); });
      zoneCouleurs.append(b); teintes.push(b);
    });

    var etat = { prix: [], couleurs: [], tri: 'collection', favoris: false };
    var p = new URLSearchParams(location.search);
    if (p.get('prix')) etat.prix = p.get('prix').split(',').map(Number).filter(Boolean);
    if (p.get('couleur')) etat.couleurs = p.get('couleur').split(',');
    if (p.get('tri')) etat.tri = p.get('tri');
    etat.favoris = p.get('favoris') === '1';
    var compteur = document.getElementById('resultats'), vide = document.getElementById('aucun'), tri = document.getElementById('tri');
    var reinit = document.getElementById('reinit');
    tri.value = etat.tri;
    var filtreFav = document.getElementById('filtre-favoris');
    filtreFav.addEventListener('click', function () { etat.favoris = !etat.favoris; appliquer(true); });
    window.addEventListener('nubdi-favoris', function () { appliquer(etat.favoris); });

    function bascule(liste, val) { var i = liste.indexOf(val); if (i === -1) liste.push(val); else liste.splice(i, 1); }
    document.querySelectorAll('[data-filtre-prix]').forEach(function (b) {
      b.addEventListener('click', function () { bascule(etat.prix, Number(b.getAttribute('data-filtre-prix'))); appliquer(true); });
    });
    document.querySelectorAll('[data-filtre-couleur]').forEach(function (b) {
      b.addEventListener('click', function () { bascule(etat.couleurs, b.getAttribute('data-filtre-couleur')); appliquer(true); });
    });
    tri.addEventListener('change', function () { etat.tri = tri.value; appliquer(true); });
    reinit.addEventListener('click', function () { etat.prix = []; etat.couleurs = []; etat.favoris = false; etat.tri = 'collection'; tri.value = 'collection'; appliquer(true); });
    var voirTout = document.getElementById('voir-tout'); if (voirTout) voirTout.addEventListener('click', function () { reinit.click(); });

    var ouvrirF = document.getElementById('filtres-ouvrir'), panneau = document.getElementById('panneau-filtres');
    ouvrirF.addEventListener('click', function () {
      var ouvert = panneau.hidden; panneau.hidden = !ouvert; ouvrirF.setAttribute('aria-expanded', String(ouvert));
    });

    function appliquer(maj) {
      document.querySelectorAll('[data-filtre-prix]').forEach(function (b) { b.setAttribute('aria-pressed', String(etat.prix.indexOf(Number(b.getAttribute('data-filtre-prix'))) !== -1)); });
      document.querySelectorAll('[data-filtre-couleur]').forEach(function (b) { b.setAttribute('aria-pressed', String(etat.couleurs.indexOf(b.getAttribute('data-filtre-couleur')) !== -1)); });
      // « Mes favoris (3) » : visible dès qu'un sac est gardé ; s'il n'y en a plus, on revient à toute la collection
      var favs = N.favoris.lire(); if (!favs.length) etat.favoris = false;
      filtreFav.hidden = !favs.length; filtreFav.setAttribute('aria-pressed', String(etat.favoris));
      filtreFav.querySelector('span').textContent = 'Mes favoris (' + favs.length + ')';
      var visibles = 0;
      cartes.forEach(function (c) {
        var s = N.sac(c.getAttribute('data-sac'));
        var okPrix = !etat.prix.length || etat.prix.indexOf(s.prix) !== -1;
        var match = !etat.couleurs.length ? null : s.variantes.filter(function (v) { return (v.familles || []).some(function (f) { return etat.couleurs.indexOf(f) !== -1; }); })[0];
        var ok = okPrix && (match !== undefined) && (!etat.favoris || favs.indexOf(s.id) !== -1);
        c.hidden = !ok; if (ok) visibles++;
        // La carte montre la couleur du filtre, sinon garde celle choisie par la cliente
        if (match) c.choisirCouleur(match, true);
        else if (!c.hasAttribute('data-choix-manuel')) c.choisirCouleur(s.variantes[0], false);
      });
      var ordre = cartes.slice();
      if (etat.tri === 'prix-croissant') ordre.sort(function (a, b) { return N.sac(a.getAttribute('data-sac')).prix - N.sac(b.getAttribute('data-sac')).prix; });
      if (etat.tri === 'prix-decroissant') ordre.sort(function (a, b) { return N.sac(b.getAttribute('data-sac')).prix - N.sac(a.getAttribute('data-sac')).prix; });
      ordre.forEach(function (c) { grille.appendChild(c); });
      compteur.textContent = visibles + ' sac' + (visibles > 1 ? 's' : '');
      vide.hidden = visibles > 0;
      var seule = etat.couleurs.length === 1 && familles.indexOf(etat.couleurs[0]) !== -1 ? etat.couleurs[0] : '';
      vitrine.montrer(seule);
      teintes.forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-famille') === seule)); });
      if (voirSacs) voirSacs.textContent = visibles === 1 ? 'Voir le sac' : visibles ? 'Voir les ' + visibles + ' sacs' : 'Voir la collection';
      reinit.hidden = !etat.prix.length && !etat.couleurs.length && !etat.favoris && etat.tri === 'collection';
      if (maj) {
        var q = new URLSearchParams();
        if (etat.prix.length) q.set('prix', etat.prix.join(','));
        if (etat.couleurs.length) q.set('couleur', etat.couleurs.join(','));
        if (etat.favoris) q.set('favoris', '1');
        if (etat.tri !== 'collection') q.set('tri', etat.tri);
        history.replaceState(null, '', location.pathname + (q.toString() ? '?' + q : '') + '#collection');
      }
    }
    appliquer(false);

    // Données structurées de la liste (SEO)
    var site = (C.site || '').replace(/\/?$/, '/');
    var ld = document.createElement('script'); ld.type = 'application/ld+json';
    ld.textContent = JSON.stringify({ '@context': 'https://schema.org', '@type': 'ItemList', name: 'La collection NUB DI',
      itemListElement: sacs.map(function (s, i) { return { '@type': 'ListItem', position: i + 1, url: site + 'sac?modele=' + s.id, name: s.nom }; }) });
    document.head.append(ld);
  });
})();
