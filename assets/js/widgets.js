/* NUB DI — petits blocs utiles, chargés après commun.js :
   1. « Ouvert / fermé » de la boutique ([data-statut-boutique]) et lien d'itinéraire ([data-itineraire]) ;
   2. calculateur de livraison par commune sur la page d'un sac ([data-calcul-livraison]) ;
   3. bouton WhatsApp flottant, en bas à gauche pour ne jamais couvrir les boutons « + » et « Ajouter ». */
(function () {
  'use strict';
  var N = window.NUBDI, C = window.NUBDI_CONFIG, B = C.boutique || {};

  /* ---- 1. Horaires de la boutique ----
     Abidjan est à l'heure UTC toute l'année : on lit l'heure UTC, juste même pour une cliente à l'étranger. */
  var JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
  function minutes(h) { var p = String(h).split(':'); return Number(p[0]) * 60 + Number(p[1] || 0); }
  function heure(h) { var m = minutes(h), r = m % 60; return Math.floor(m / 60) + ' h' + (r ? ' ' + String(r).padStart(2, '0') : ''); }
  function travaille(d) { return (B.jours || []).indexOf(d.getUTCDay()) !== -1 && (B.fermetures || []).indexOf(d.toISOString().slice(0, 10)) === -1; }
  N.statutBoutique = function (date) {
    var d = date || new Date(), m = d.getUTCHours() * 60 + d.getUTCMinutes();
    if (travaille(d) && m >= minutes(B.ouverture) && m < minutes(B.fermeture)) return { ouvert: true, texte: 'Ouvert maintenant, jusqu’à ' + heure(B.fermeture) };
    for (var i = 0; i < 7; i++) {
      var j = new Date(d.getTime() + i * 86400000);
      if (!travaille(j) || (i === 0 && m >= minutes(B.ouverture))) continue;
      return { ouvert: false, texte: 'Fermé, ouvre ' + (i === 0 ? 'aujourd’hui' : i === 1 ? 'demain' : JOURS[j.getUTCDay()]) + ' à ' + heure(B.ouverture) };
    }
    return { ouvert: false, texte: 'Fermé en ce moment' };
  };
  var zones = document.querySelectorAll('[data-statut-boutique]'), dernier = '';
  function majStatut() {
    var s = N.statutBoutique(); if (s.texte === dernier) return; dernier = s.texte;
    zones.forEach(function (z) { z.textContent = s.texte; z.classList.toggle('ouvert', s.ouvert); z.hidden = false; });
  }
  if (zones.length && B.ouverture && B.fermeture) { majStatut(); setInterval(majStatut, 30000); }
  if (B.itineraire) document.querySelectorAll('[data-itineraire]').forEach(function (a) { a.href = B.itineraire; });

  /* ---- 2. Calculateur de livraison ---- */
  var id = new URLSearchParams(location.search).get('modele');
  N.quandPret(function () {
    var bloc = document.querySelector('[data-calcul-livraison]'), s = id && N.sac(id); if (!bloc || !s) return;
    var choix = bloc.querySelector('select'), res = bloc.querySelector('[data-calcul-resultat]'), regle = document.querySelector('.livraison-ligne');
    C.livraison.zones.forEach(function (z) { var o = document.createElement('option'); o.value = z.id; o.textContent = z.libelle; choix.append(o); });
    function ligne(texte, fort) { var p = document.createElement(fort ? 'strong' : 'span'); p.textContent = texte; return p; }
    function calculer() {
      var zone = choix.value, frais = N.livraison.frais(zone);
      res.replaceChildren(); regle.hidden = !!zone;
      if (zone) res.append(ligne('Livraison : ' + (frais ? N.argent(frais) : 'offerte')), ligne('Total avec livraison : ' + N.argent(s.prix + frais), true));
    }
    function reprendre() { choix.value = N.commune.lire(); calculer(); }
    choix.addEventListener('change', function () { N.commune.garder(choix.value); calculer(); });
    window.addEventListener('nubdi-commune', reprendre);      // commune choisie dans le panier
    window.addEventListener('nub-livraison-change', calculer); // fin de la promo, si elle est allumée
    reprendre(); bloc.hidden = false;
  });

  /* ---- 3. WhatsApp flottant (sauf sur la page Contact, déjà faite pour ça) ---- */
  var icone = document.querySelector('.pied-reseaux [data-wa-general] svg');
  if (icone && !document.querySelector('.contact-grille')) {
    var lienWa = function (classe) {
      var a = document.createElement('a'); a.className = classe; a.target = '_blank'; a.rel = 'noopener';
      a.href = N.wa('Bonjour NUB DI, '); a.setAttribute('aria-label', 'Nous écrire sur WhatsApp'); a.append(icone.cloneNode(true));
      a.addEventListener('click', function () { try { if (typeof window.fbq === 'function') window.fbq('track', 'Contact'); } catch (e) {} });
      N.quandPret(function () { var s = id && N.sac(id); if (s) a.href = N.wa('Bonjour NUB DI, j’ai une question sur le sac ' + s.nom + '.'); });
      return a;
    };
    var wa = lienWa('wa-flottant'); document.body.append(wa);
    // Page d'un sac sur téléphone : WhatsApp va dans la barre du bas, et le bouton flottant s'efface quand elle est là
    var barre = document.querySelector('.barre-mobile'); if (barre) barre.insertBefore(lienWa('wa-barre'), barre.querySelector('button'));
    // On s'efface devant les couleurs de l'accueil et devant le pied de page (qui a déjà son lien WhatsApp), pour ne rien couvrir
    if ('IntersectionObserver' in window) {
      var genants = new Set(), oeil = new IntersectionObserver(function (liste) {
        liste.forEach(function (e) { if (e.isIntersecting) genants.add(e.target); else genants.delete(e.target); });
        wa.classList.toggle('efface', genants.size > 0);
      });
      document.querySelectorAll('.vitrine, .pied').forEach(function (z) { oeil.observe(z); });
      if (document.querySelector('.vitrine')) wa.classList.add('efface'); // pas d'apparition furtive au chargement
    }
  }
})();
