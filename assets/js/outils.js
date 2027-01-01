/* NUB DI — outils pour choisir un sac (accueil et page d'un sac), chargés après widgets.js :
   1. taille du sac dessinée à l'échelle, à côté d'un téléphone ;  2. comparer deux sacs ;
   3. envoyer ses favoris sur WhatsApp ;  4. « Prévenez-moi » quand une couleur est épuisée. */
(function () {
  'use strict';
  var N = window.NUBDI;
  function el(t, c, txt) { var e = document.createElement(t); if (c) e.className = c; if (txt != null) e.textContent = txt; return e; }
  function titre(s) { return s.nom.charAt(0) + s.nom.slice(1).toLowerCase(); }

  /* ---- Dimensions lues dans les détails du sac (« Largeur à la base : 27–30 cm »), en centimètres. Une fourchette donne son milieu. ---- */
  N.dimensions = function (v) {
    var bloc = (v.details || [])[0], r = {}; if (!bloc) return null;
    var lignes = bloc.lignes || [], fin = lignes.findIndex(function (l) { return /pochette assortie/i.test(l); }); // la suite décrit la pochette
    if (fin !== -1) lignes = lignes.slice(0, fin + 1);
    lignes.forEach(function (l) {
      var m = l.match(/^(.+?) : (\d+(?:,\d+)?)(?:–(\d+(?:,\d+)?))? cm/); if (!m) return;
      var a = parseFloat(m[2].replace(',', '.')), b = m[3] ? parseFloat(m[3].replace(',', '.')) : a, c = (a + b) / 2, k = m[1];
      if (/^Largeur à la base/.test(k)) r.base = c;
      else if (/^Largeur/.test(k)) r.haut = Math.max(r.haut || 0, c);
      else if (/^Hauteur totale/.test(k)) r.total = c;
      else if (/^Hauteur (du corps|sans anses|au centre|sur les côtés)/.test(k)) r.corps = Math.max(r.corps || 0, c);
      else if (/^Profondeur/.test(k) && !r.profondeur) r.profondeur = c;
    });
    r.haut = r.haut || r.base; r.base = r.base || r.haut; r.largeur = Math.max(r.haut || 0, r.base || 0);
    return r.largeur && r.corps ? r : null;
  };
  function cm(n) { return String(Math.round(n)) + ' cm'; }

  /* ---- 1. Dessin à l'échelle ---- */
  var NS = 'http://www.w3.org/2000/svg';
  function forme(t, a) { var e = document.createElementNS(NS, t); Object.keys(a).forEach(function (k) { e.setAttribute(k, a[k]); }); return e; }
  var TEL = { l: 7.5, h: 15.5 };
  N.dessinTaille = function (s, v) {
    var d = N.dimensions(v); if (!d) return null;
    var H = Math.max(d.total || d.corps, TEL.h), L = d.largeur + TEL.l + 9, sol = H + 1, x = 1 + d.largeur / 2, y = sol - d.corps;
    var svg = forme('svg', { viewBox: '0 0 ' + (L + 1) + ' ' + (sol + 1), role: 'img', 'aria-label': 'Dessin à l’échelle du sac ' + s.nom });
    var teinte = (N.pastille(v.couleur).match(/#[0-9a-f]{3,8}/i) || ['#ccc'])[0];
    if (d.total && d.total > d.corps + 1) { var rx = d.haut * .27, ry = d.total - d.corps; svg.append(forme('path', { d: 'M' + (x - rx) + ' ' + (y + 1) + 'C' + (x - rx) + ' ' + (y - ry * 1.3) + ' ' + (x + rx) + ' ' + (y - ry * 1.3) + ' ' + (x + rx) + ' ' + (y + 1), fill: 'none', stroke: '#28231f', 'stroke-width': .9, 'stroke-linecap': 'round' })); }
    var h = d.haut / 2, b = d.base / 2;
    svg.append(forme('path', { d: 'M' + (x - h) + ' ' + y + 'L' + (x + h) + ' ' + y + 'L' + (x + b) + ' ' + sol + 'L' + (x - b) + ' ' + sol + 'Z', fill: teinte, stroke: '#28231f', 'stroke-width': .5, 'stroke-linejoin': 'round' }));
    var tx = d.largeur + 8;
    svg.append(forme('rect', { x: tx, y: sol - TEL.h, width: TEL.l, height: TEL.h, rx: 1, fill: '#28231f' }), forme('rect', { x: tx + .4, y: sol - TEL.h + .4, width: TEL.l - .8, height: TEL.h - .8, rx: .7, fill: '#f8f5f0' }),
      forme('path', { d: 'M0 ' + sol + 'H' + (L + 1), stroke: '#b8955a', 'stroke-width': .3 }));
    return { svg: svg, d: d };
  };
  var id = new URLSearchParams(location.search).get('modele'), zoneTaille = document.querySelector('[data-taille]');
  function taille(s, v) {
    if (!zoneTaille) return;
    var r = N.dessinTaille(s, v); zoneTaille.replaceChildren(); zoneTaille.hidden = !r; if (!r) return;
    var cadre = el('div', 'taille-dessin'); cadre.append(r.svg);
    zoneTaille.append(el('h2', null, 'Sa taille, à côté d’un téléphone'), cadre, el('p', 'taille-mesures', 'Environ ' + cm(r.d.largeur) + ' de large et ' + cm(r.d.corps) + ' de haut, sans l’anse'),
      el('p', 'taille-note', 'Dessin à l’échelle, d’après les dimensions. La forme est simplifiée. Téléphone : 15,5 cm de haut.'));
  }

  /* ---- 4. Couleur épuisée : demander à être prévenue (message WhatsApp que la cliente envoie elle-même) ---- */
  var prevenir = document.getElementById('prevenir');
  function alerte(s, v) {
    if (!prevenir) return; prevenir.hidden = !N.epuise(s, v.nom);
    prevenir.href = N.wa('Bonjour NUB DI, pouvez-vous me prévenir quand le sac ' + s.nom + ' — ' + v.nom + ' sera de nouveau disponible ? Merci !');
  }
  window.addEventListener('nubdi-couleur', function (e) { taille(e.detail.sac, e.detail.variante); alerte(e.detail.sac, e.detail.variante); });

  /* ---- 2. Comparer deux sacs ---- */
  function comparer(a, b) {
    var sacs = N.sacs(), d = el('dialog', 'comparateur'); if (sacs.length < 2 || typeof d.showModal !== 'function') return;
    d.setAttribute('aria-labelledby', 'titre-comparer');
    var tete = el('div', 'tiroir-tete'), h = el('h2', null, 'Comparer deux sacs'), x = el('button', 'bouton-icone', '×'); h.id = 'titre-comparer';
    x.type = 'button'; x.setAttribute('aria-label', 'Fermer la comparaison'); x.addEventListener('click', function () { d.close(); }); tete.append(h, x);
    var zone = el('div', 'comparateur-zone'), choix = [a || sacs[0], b || sacs.filter(function (s) { return s !== (a || sacs[0]); })[0]];
    function colonne(k) {
      var s = choix[k], v = s.variantes.filter(function (y) { return !N.epuise(s, y.nom) && y.images[0]; })[0] || s.variantes[0], c = el('div', 'comparateur-sac'), sel = el('select');
      sel.setAttribute('aria-label', k ? 'Deuxième sac' : 'Premier sac');
      sacs.forEach(function (y) { var o = el('option', null, titre(y)); o.value = y.id; o.selected = y === s; o.disabled = y === choix[1 - k]; sel.append(o); });
      sel.addEventListener('change', function () { choix[k] = N.sac(sel.value); dessiner(); zone.querySelectorAll('select')[k].focus(); });
      var img = el('img'); img.width = 300; img.height = 300; img.alt = s.nom; if (v.images[0]) img.src = N.img(v.images[0].f, true);
      var m = N.dimensions(v), l = el('dl');
      function ligne(nom, val) { var dd = el('dd'); if (typeof val === 'string') dd.textContent = val; else dd.append(val); l.append(el('dt', null, nom), dd); }
      ligne('Prix', N.argent(s.prix));
      ligne('Largeur', m ? cm(m.largeur) : 'Non précisée'); ligne('Hauteur sans l’anse', m ? cm(m.corps) : 'Non précisée'); ligne('Profondeur', m && m.profondeur ? cm(m.profondeur) : 'Non précisée');
      var coul = el('span', 'comparateur-couleurs'); s.variantes.forEach(function (y) { var p = el('span', 'rond'); p.style.background = N.pastille(y.couleur); p.title = y.nom; coul.append(p); });
      coul.setAttribute('role', 'img'); coul.setAttribute('aria-label', String(s.variantes.length)); ligne('Couleurs', coul);
      ligne('Peut contenir', s.contenance || 'Non précisé');
      var lien = el('a', 'bouton', 'Voir ce sac'); lien.href = N.lienSac(s.id, v.slug);
      c.append(sel, img, l, lien); return c;
    }
    function dessiner() { zone.replaceChildren(colonne(0), colonne(1)); }
    dessiner(); d.append(tete, zone);
    d.addEventListener('click', function (e) { if (e.target === d) d.close(); }); d.addEventListener('close', function () { d.remove(); });
    document.body.append(d); d.showModal();
  }
  N.quandPret(function () {
    document.querySelectorAll('[data-comparer]').forEach(function (b) {
      if (N.sacs().length < 2) return; b.hidden = false;
      b.addEventListener('click', function () { var s = id && N.sac(id), l = N.sacs(), f = N.favoris.lire().map(N.sac); comparer(s || f[0], s ? l[(l.indexOf(s) + 1) % l.length] : f[1]); });
    });

    /* ---- 3. Envoyer ses favoris : la cliente choisit à qui dans WhatsApp ---- */
    var envoi = document.querySelector('[data-envoyer-favoris]'); if (!envoi) return;
    function maj() {
      var l = N.favoris.lire().map(N.sac); envoi.hidden = !l.length; if (!l.length) return;
      var en = document.documentElement.lang === 'en';
      envoi.href = 'https://wa.me/?text=' + encodeURIComponent((en ? 'My favourite NUB DI bags:' : 'Mes sacs préférés chez NUB DI :') + '\n\n' + l.slice(0, 15).map(function (s) { return titre(s) + ', ' + N.argent(s.prix) + '\n' + new URL(N.lienSac(s.id), location.href).href; }).join('\n\n'));
    }
    window.addEventListener('nubdi-favoris', maj); maj();
  });
})();
