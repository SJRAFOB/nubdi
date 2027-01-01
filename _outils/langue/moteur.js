/* NUB DI — traduction anglaise (chargée seulement quand le visiteur a choisi EN).
   Fichier généré par _outils/langue/faire-en.py : modifier les textes là-bas, pas ici.
   Les textes sont traduits à l'affichage, d'après le texte français exact.
   Un texte ajouté ou modifié dans l'admin reste en français tant qu'il n'est pas ajouté au dictionnaire.
   Les messages WhatsApp envoyés à la boutique restent en français. */
(function () {
  'use strict';
  var D = __DICT__, C = __COULEURS__, M = __MESURES__;
  var d = document, html = d.documentElement, fait = new Set();
  function a(o, k) { return Object.prototype.hasOwnProperty.call(o, k) ? o[k] : null; }
  function norm(s) { return String(s).replace(/\s+/g, ' ').trim(); }
  function chiffres(s) { return s.replace(/(\d{1,3})((?: \d{3})+)(?= ?F ?CFA)/g, function (m, x, y) { return x + y.replace(/ /g, ','); }); }
  function coul(s) { return a(C, s) || a(D, s) || s; }
  function frais(s) { s = s.replace(/^de (.+) à (.+FCFA)/, 'from $1 to $2'); return chiffres(s).replace(/(\d) (\d{3})/g, '$1,$2').replace(/ ou /g, ' or ').replace('selon la commune', 'depending on the area'); }
  // « PÉTALIA Moka » : le nom en majuscules, puis la couleur
  function nomCouleur(s) {
    var m = s.match(/^((?:[^\sa-zà-ÿ]+ )*?[^\sa-zà-ÿ]+) (?=\S*[a-zà-ÿ])(.+)$/);
    return m ? m[1] + ' ' + coul(m[2]) : s;
  }
  function vue(s) { return a(D, s) || s; }
  var JOURS_EN = { 'aujourd’hui': 'today', demain: 'tomorrow', lundi: 'on Monday', mardi: 'on Tuesday', mercredi: 'on Wednesday', jeudi: 'on Thursday', vendredi: 'on Friday', samedi: 'on Saturday', dimanche: 'on Sunday' };
  function heureEn(t) { var m = t.match(/^(\d+) h(?: (\d+))?$/); if (!m) return t; var h = Number(m[1]); return (h % 12 || 12) + (m[2] ? ':' + m[2] : '') + (h < 12 ? ' am' : ' pm'); }
  function joursEn(t) { return t.replace(/dimanche|lundi|mardi|mercredi|jeudi|vendredi|samedi/gi, function (j) { return JOURS_EN[j.toLowerCase()].slice(3); }); }
  var MOTIFS = [
    [/^Livraison estimée : entre (.+) et (.+)$/, function (m) { return 'Estimated delivery: between ' + joursEn(m[1]) + ' and ' + joursEn(m[2]); }],
    [/^(Du )?((?:lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche).*), de (\d+ h(?: \d+)?) à (\d+ h(?: \d+)?)$/i, function (m) { return joursEn(m[2]).replace(' au ', ' to ').replace(' et ', ' and ') + ', ' + heureEn(m[3]) + ' to ' + heureEn(m[4]); }],
    [/^Environ (\d+) cm de large et (\d+) cm de haut, sans l’anse$/, function (m) { return 'About ' + m[1] + ' cm wide and ' + m[2] + ' cm tall, without the handle'; }],
    [/^Dessin à l’échelle du sac (.+)$/, function (m) { return 'Scale drawing of the ' + m[1] + ' bag'; }],
    [/^Mes favoris \((\d+)\)$/, function (m) { return 'My favourites (' + m[1] + ')'; }],
    [/^Garder (.+) dans les favoris$/, function (m) { return 'Keep ' + m[1] + ' in favourites'; }],
    [/^Retirer (.+) des favoris$/, function (m) { return 'Remove ' + m[1] + ' from favourites'; }],
    [/^(.+) est dans vos favoris\.$/, function (m) { return m[1] + ' is in your favourites.'; }],
    [/^(.+) n’est plus dans vos favoris\.$/, function (m) { return m[1] + ' is no longer in your favourites.'; }],
    [/^Ajouter (.+) au panier$/, function (m) { return 'Add ' + nomCouleur(m[1]) + ' to cart'; }],
    [/^Commander (.+) sur WhatsApp$/, function (m) { return 'Order ' + nomCouleur(m[1]) + ' on WhatsApp'; }],
    [/^Couleurs de (.+) \((\d+)\)$/, function (m) { return m[1] + ' colours (' + m[2] + ')'; }],
    [/^Afficher (.+)$/, function (m) { return 'Show ' + m[1]; }],
    [/^Voir les (\d+) couleurs de (.+)$/, function (m) { return 'See all ' + m[1] + ' colours of ' + m[2]; }],
    [/^Ouvert maintenant, jusqu’à (.+)$/, function (m) { return 'Open now, until ' + heureEn(m[1]); }],
    [/^Fermé, ouvre (.+) à (.+)$/, function (m) { return 'Closed, opens ' + (JOURS_EN[m[1]] || m[1]) + ' at ' + heureEn(m[2]); }],
    [/^Total avec livraison : (.+)$/, function (m) { return 'Total with delivery: ' + chiffres(m[1]); }],
    [/^Livraison : offerte$/, function () { return 'Delivery: free'; }],
    [/^Commande n° (\d+) enregistrée\.( Un e-mail vient de vous être envoyé\.)?$/, function (m) { return 'Order no. ' + m[1] + ' saved.' + (m[2] ? ' An email has just been sent to you.' : ''); }],
    [/^Payer (.+) avec Wave$/, function (m) { return 'Pay ' + chiffres(m[1]) + ' with Wave'; }],
    [/^Merci ! Votre commande n° (\d+) est payée\. La boutique vous contacte pour organiser la livraison\.$/, function (m) { return 'Thank you! Your order no. ' + m[1] + ' is paid. The shop will contact you to arrange delivery.'; }],
    [/^Voir les (\d+) sacs$/, function (m) { return 'See the ' + m[1] + ' bags'; }],
    [/^Voir (.+?) : photo (\d+)$/, function (m) { return 'View ' + m[1] + ': photo ' + m[2]; }],
    [/^Voir (.+?) : (.+)$/, function (m) { return 'View ' + m[1] + ': ' + vue(m[2]); }],
    [/^Voir (.+?) en (.+)$/, function (m) { return 'See ' + m[1] + ' in ' + coul(m[2]); }],
    [/^(.+) — Sac à main (.+) \| NUB DI$/, function (m) { return m[1] + ' — Handbag ' + chiffres(m[2]) + ' | NUB DI'; }],
    [/^([^—]+) — ([^,×]+?) × (\d+)$/, function (m) { return m[1] + ' — ' + coul(m[2]) + ' × ' + m[3]; }],
    [/^([^—]+) — ([^,]+?), (.+)$/, function (m) { return m[1] + ' — ' + coul(m[2]) + ', ' + vue(m[3]); }],
    [/^([^—]+) — ([^,]+)$/, function (m) { var c = coul(m[2]); return c === m[2] ? null : m[1] + ' — ' + c; }],
    [/^Ouvrir le panier, (\d+) articles?$/, function (m) { return 'Open the cart, ' + m[1] + (m[1] === '1' ? ' item' : ' items'); }],
    [/^(Augmenter|Diminuer) la quantité de (.+)$/, function (m) { return (m[1] === 'Augmenter' ? 'Increase' : 'Decrease') + ' the quantity of ' + nomCouleur(m[2]); }],
    [/^Retirer (.+) du panier$/, function (m) { return 'Remove ' + nomCouleur(m[1]) + ' from the cart'; }],
    [/^(.+) est dans votre panier\.$/, function (m) { return nomCouleur(m[1]) + ' is in your cart.'; }],
    [/^(.+) \(épuisé\)$/, function (m) { return coul(m[1]) + ' (sold out)'; }],
    [/^(.+) épuisé$/, function (m) { return nomCouleur(m[1]) + ' sold out'; }],
    [/^(\d+) sacs?$/, function (m) { return m[1] + (m[1] === '1' ? ' bag' : ' bags'); }],
    [/^Photo (\d+) sur (\d+)$/, function (m) { return 'Photo ' + m[1] + ' of ' + m[2]; }],
    [/^Livraison \((.+)\)$/, function (m) { return 'Delivery (' + m[1] + ')'; }],
    [/^Livraison : (.+)$/, function (m) { return 'Delivery: ' + frais(m[1]).replace(/ · Paiement à la livraison/, ' · Pay on delivery'); }],
    [/^Commandez maintenant : livraison gratuite à Abidjan et Grand-Bassam · Il vous reste (.+) · Après : (.+)$/, function (m) {
      return 'Order now: free delivery in Abidjan and Grand-Bassam · Time left: ' + m[1] + ' · After that: ' + frais(m[2]); }],
    [/^(.+?) : (.+)$/, function (m) {
      var l = a(M, m[1]); if (!l) return null;
      return l + ': ' + m[2].replace(', pour un porté épaule', ', for shoulder carry').replace('Petite pochette assortie', 'Small matching pouch'); }],
    [/\d{1,3}(?: \d{3})+ ?F ?CFA/, function (m, s) { return chiffres(s); }]
  ];
  function tr(s) {
    if (!s || fait.has(s) || !/[A-Za-zÀ-ÿ\d]/.test(s)) return null;
    var t = a(D, s);
    if (t === null) for (var i = 0; i < MOTIFS.length; i++) {
      var m = s.match(MOTIFS[i][0]);
      if (m) { t = MOTIFS[i][1](m, s); if (t !== null && t !== s) break; t = null; }
    }
    if (t === null || t === s) return null;
    fait.add(t); return t;
  }
  function exclu(e) { return !e || e.closest('script,style,noscript,textarea,[data-sans-trad]'); }
  function texte(n) {
    if (exclu(n.parentElement)) return;
    var v = n.nodeValue, t = tr(norm(v)); if (t === null) return;
    n.nodeValue = v.match(/^\s*/)[0] + t + v.match(/\s*$/)[0];
  }
  var ATTRS = ['alt', 'aria-label', 'title', 'placeholder'];
  function attributs(e) {
    if (exclu(e)) return;
    for (var i = 0; i < ATTRS.length; i++) {
      var v = e.getAttribute(ATTRS[i]); if (v === null) continue;
      var t = tr(norm(v)); if (t !== null) e.setAttribute(ATTRS[i], t);
    }
  }
  function tout(racine) {
    if (racine.nodeType === 3) { texte(racine); return; }
    if (racine.nodeType !== 1 && racine.nodeType !== 9) return;
    if (racine.nodeType === 1) attributs(racine);
    var w = d.createTreeWalker(racine, 5), n;
    while ((n = w.nextNode())) { if (n.nodeType === 3) texte(n); else attributs(n); }
  }
  function titre() { var t = tr(norm(d.title)); if (t !== null) d.title = t; }
  window.NUBDI_T = function (s) { return tr(norm(s)) || s; };
  function demarrer() {
    tout(d.body); titre();
    new MutationObserver(function (liste) {
      liste.forEach(function (r) {
        if (r.type === 'childList') r.addedNodes.forEach(tout);
        else if (r.type === 'characterData') texte(r.target);
        else if (r.type === 'attributes') attributs(r.target);
        if (r.target === d.querySelector('title') || (r.target.parentNode && r.target.parentNode.nodeName === 'TITLE')) titre();
      });
    }).observe(html, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
    if (window.NUBDI_MONTRER) window.NUBDI_MONTRER();
  }
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', demarrer); else demarrer();
})();
