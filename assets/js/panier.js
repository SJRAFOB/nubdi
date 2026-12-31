/* NUB DI — panier (localStorage) + commande groupée sur WhatsApp.
   Reprend le fonctionnement de cart.js du site actuel, avec en plus :
   frais de livraison dans le total, zone de livraison, panier vidé quand la cliente confirme l'envoi,
   emplacement Wave (affiché seulement s'il est configuré). */
(function () {
  'use strict';
  var N = window.NUBDI, C = window.NUBDI_CONFIG;
  var CLE = 'nub-di-panier-v2', ANCIENNE = 'nub-di-cart-v1', MAX = 99;
  var panier = [];

  function ligneValide(x) {
    if (!x || typeof x.sac !== 'string' || typeof x.couleur !== 'string' || !Number.isInteger(x.qte) || x.qte < 1 || x.qte > MAX) return false;
    var s = N.sac(x.sac); if (!s) return false;
    return s.variantes.some(function (v) { return v.nom === x.couleur; }) && !N.epuise(s, x.couleur);
  }
  function charger() {
  try {
    var brut = JSON.parse(localStorage.getItem(CLE) || '[]');
    if (Array.isArray(brut)) panier = brut.filter(ligneValide).slice(0, 100);
    // Reprise du panier de l'ancien site (même domaine) : les prix sont recalculés depuis les données
    var ancien = JSON.parse(localStorage.getItem(ANCIENNE) || '[]');
    if (Array.isArray(ancien) && ancien.length && !panier.length) {
      ancien.forEach(function (x) {
        if (!x || typeof x.model !== 'string') return;
        var s = N.sacs().filter(function (b) { return b.nom === x.model.toUpperCase(); })[0];
        var l = s && { sac: s.id, couleur: x.color, qte: Math.min(MAX, Math.max(1, parseInt(x.qty, 10) || 1)) };
        if (l && ligneValide(l)) panier.push(l);
      });
    }
  } catch (e) {}
  }

  function detail(l) {
    var s = N.sac(l.sac), v = s.variantes.filter(function (x) { return x.nom === l.couleur; })[0];
    return { id: s.id + '|' + v.nom, sac: s, v: v, nom: s.nom, couleur: v.nom, prix: s.prix, qte: l.qte, image: (v.images[0] || {}).f || '', alt: (v.images[0] || {}).alt || '' };
  }
  function lignes() { return panier.map(detail); }
  function sousTotal() { return lignes().reduce(function (s, x) { return s + x.prix * x.qte; }, 0); }
  function nombre() { return panier.reduce(function (s, x) { return s + x.qte; }, 0); }
  function sauver() {
    try { localStorage.setItem(CLE, JSON.stringify(panier)); localStorage.removeItem(ANCIENNE); } catch (e) {}
    var n = nombre();
    document.querySelectorAll('.panier-compteur').forEach(function (c) { c.textContent = n; c.setAttribute('data-vide', String(!n)); });
    document.querySelectorAll('.panier-bouton').forEach(function (b) { b.setAttribute('aria-label', 'Ouvrir le panier, ' + n + ' article' + (n > 1 ? 's' : '')); });
  }

  var dialog, corps, titre;
  function el(tag, texte, cls) { var n = document.createElement(tag); if (texte !== undefined) n.textContent = texte; if (cls) n.className = cls; return n; }
  function bouton(texte, fn, cls) { var b = el('button', texte, cls); b.type = 'button'; b.addEventListener('click', fn); return b; }
  function ouvrir() { if (!dialog.open) { dialog.showModal(); } corps.scrollTop = 0; }
  function fermer() { dialog.close(); }

  function afficherPanier() {
    titre.textContent = 'Votre panier'; dialog.dataset.vue = 'panier'; corps.replaceChildren();
    if (!panier.length) {
      corps.append(el('p', 'Votre panier est vide. Découvrez la collection et choisissez votre sac.', 'note'));
      var a = el('a', 'Découvrir la collection', 'bouton'); a.href = (window.NUBDI_RACINE || '') + 'index.html#collection'; a.addEventListener('click', fermer);
      corps.append(a); return;
    }
    lignes().forEach(function (x, i) {
      var row = el('div', undefined, 'ligne-panier');
      var img = el('img'); img.src = N.img(x.image, true); img.alt = x.nom + ' — ' + x.couleur; img.width = 76; img.height = 76; img.loading = 'lazy';
      var info = el('div'), h = el('h3'), lien = el('a', x.nom + ' — ' + x.couleur);
      lien.href = N.lienSac(x.sac.id, x.v.slug); h.append(lien);
      info.append(h, el('p', N.argent(x.prix)));
      var q = el('div', undefined, 'quantite');
      var moins = bouton('−', function () { panier[i].qte--; if (!panier[i].qte) panier.splice(i, 1); sauver(); afficherPanier(); });
      moins.setAttribute('aria-label', 'Diminuer la quantité de ' + x.nom + ' ' + x.couleur);
      var plus = bouton('+', function () { if (panier[i].qte < MAX) { panier[i].qte++; sauver(); N.pixel('AddToCart', [Object.assign({}, x, { qte: 1 })]); } afficherPanier(); });
      plus.disabled = x.qte >= MAX; plus.setAttribute('aria-label', 'Augmenter la quantité de ' + x.nom + ' ' + x.couleur);
      var out = el('output', String(x.qte)); out.setAttribute('aria-label', 'Quantité');
      var ret = bouton('Retirer', function () { panier.splice(i, 1); sauver(); afficherPanier(); }, 'retirer');
      ret.setAttribute('aria-label', 'Retirer ' + x.nom + ' ' + x.couleur + ' du panier');
      q.append(moins, out, plus, ret); info.append(q); row.append(img, info); corps.append(row);
    });
    var recap = el('div', undefined, 'recap');
    var l1 = el('div'); l1.append(el('span', 'Sous-total'), el('strong', N.argent(sousTotal())));
    recap.append(l1); corps.append(recap,
      el('p', N.livraison.politique() + ' · Paiement à la livraison · Inspectez votre sac avant de payer.', 'note'),
      bouton('Commander', afficherCommande, 'bouton'),
      bouton('Continuer mes achats', fermer, 'lien-texte'));
  }

  /* ---- Commande enregistrée et e-mails automatiques (fonction Supabase « commandes »). Éteint tant que config-supabase.js ne l'allume pas.
     WhatsApp reste le chemin principal : si l'enregistrement échoue, la cliente n'est pas bloquée. ---- */
  var derniereCommande = null;
  function enregistrerCommande(d) {
    if (!N.commandesEnLigne() || !window.crypto || !crypto.randomUUID) return Promise.resolve(null);
    var signature = JSON.stringify(d);
    // Même commande renvoyée (retour en arrière, double appui) : même identifiant, donc ni doublon ni second e-mail
    if (!derniereCommande || derniereCommande.signature !== signature) derniereCommande = { signature: signature, id: crypto.randomUUID() };
    // Texte simple et « keepalive » : la demande part même si WhatsApp prend la place de la page
    return fetch(window.NUBDI_SUPABASE.url.replace(/\/+$/, '') + '/functions/v1/commandes', { method: 'POST', keepalive: true, headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify(Object.assign({ id: derniereCommande.id }, d)) })
      .then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; });
  }

  function waveActif() { var w = (C.paiement || {}).wave || {}; return !!(w.lien || w.qrCode); }

  function afficherCommande() {
    if (!panier.length) { afficherPanier(); return; }
    titre.textContent = 'Votre commande'; dialog.dataset.vue = 'commande'; corps.replaceChildren();
    var retour = bouton('← Retour au panier', afficherPanier, 'lien-texte');
    var f = el('form', undefined, 'formulaire'); f.noValidate = true; f.id = 'form-commande';
    var zones = C.livraison.zones.map(function (z) { var base = N.livraison.frais(z.id); return '<option value="' + z.id + '">' + z.libelle + (base ? ' (' + N.argent(base) + ')' : '') + '</option>'; }).join('');
    var w = (C.paiement || {}).wave || {};
    function nomZone(id) { var z = C.livraison.zones.filter(function (x) { return x.id === id; })[0]; return z ? z.libelle : id; }
    f.innerHTML =
      '<h3 class="surtitre">Vos coordonnées</h3>' +
      '<label>Nom et prénom<input name="nom" autocomplete="name" required maxlength="160" placeholder="Votre nom complet"></label>' +
      '<label>Téléphone / WhatsApp<input name="tel" type="tel" inputmode="tel" autocomplete="tel" required minlength="8" maxlength="30" placeholder="+225 07 00 00 00 00"></label>' +
      (N.commandesEnLigne() ? '<label>E-mail (facultatif)<input name="email" type="email" inputmode="email" autocomplete="email" maxlength="254" placeholder="Pour recevoir la confirmation"></label>' +
        '<label class="visuellement-cache" aria-hidden="true">Site<input name="site" tabindex="-1" autocomplete="off"></label>' : '') +
      '<label>Commune de livraison<select name="zone" required><option value="" selected disabled>Choisissez votre commune</option>' + zones + '</select></label>' +
      '<label>Quartier et repère<input name="adresse" autocomplete="street-address" required maxlength="500" placeholder="Ex. : Angré 8e tranche, près de la pharmacie"></label>' +
      '<fieldset><legend>Paiement</legend>' +
        '<label class="choix"><input type="radio" name="paiement" value="livraison" checked> <span>Paiement à la livraison<br><small>Inspectez votre sac avant de payer.</small></span></label>' +
        /* ===== EMPLACEMENT WAVE : apparaît seulement si config.js contient un lien ou un QR code Wave ===== */
        /* ===== EMPLACEMENT WAVE API (futur) : quand C.paiement.waveApi.actif sera true, ajouter ici une option
           « Payer avec Wave » qui appelle C.paiement.waveApi.urlFonction (fonction serveur) puis ouvre le lien de paiement renvoyé. ===== */
        (waveActif() ? '<label class="choix"><input type="radio" name="paiement" value="wave"> <span>Payer avec Wave</span></label>' +
          '<div class="wave-bloc" data-wave hidden>' + (w.lien ? '<a class="bouton bouton-secondaire" target="_blank" rel="noopener" href="' + encodeURI(w.lien) + '">Ouvrir le paiement Wave</a>' : '') +
          (w.qrCode ? '<img src="' + (window.NUBDI_RACINE || '') + encodeURI(w.qrCode) + '" width="160" height="160" alt="QR code de paiement Wave NUB DI">' : '') +
          '<p class="note">Indiquez dans WhatsApp que vous avez payé par Wave.</p></div>' : '') +
      '</fieldset>' +
      '<h3 class="surtitre">Récapitulatif</h3><div class="recap" data-recap></div>' +
      '<p class="note" data-politique></p>' +
      '<button type="submit" class="bouton">Confirmer sur WhatsApp</button>' +
      '<p class="note">Finalisez votre commande sur WhatsApp. Aucun paiement en ligne.</p>';
    corps.append(retour, f);
    function recap() {
      var zone = f.elements.zone.value, frais = N.livraison.frais(zone), r = f.querySelector('[data-recap]'); r.replaceChildren();
      lignes().forEach(function (x) { var d = el('div'); d.append(el('span', x.nom + ' — ' + x.couleur + ' × ' + x.qte), el('span', N.argent(x.prix * x.qte))); r.append(d); });
      var dl = el('div'); dl.append(el('span', zone ? 'Livraison (' + nomZone(zone) + ')' : 'Livraison'), el('span', !zone ? 'Selon la commune' : frais ? N.argent(frais) : 'Offerte')); r.append(dl);
      var t = el('div', undefined, 'total'); t.append(el('strong', zone ? 'Total' : 'Total hors livraison'), el('strong', N.argent(sousTotal() + frais))); r.append(t);
    }
    f.elements.zone.value = N.commune.lire(); // déjà choisie sur la page d'un sac, sinon « Choisissez votre commune »
    f.elements.zone.addEventListener('change', function () { N.commune.garder(f.elements.zone.value); window.dispatchEvent(new Event('nubdi-commune')); recap(); }); recap(); N.livraison.rafraichir();
    f.querySelectorAll('input[name="paiement"]').forEach(function (r) { r.addEventListener('change', function () { var b = f.querySelector('[data-wave]'); if (b) b.hidden = f.elements.paiement.value !== 'wave'; }); });
    N.pixel('InitiateCheckout', lignes());
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      var val = function (k) { return String(f.elements[k].value || '').trim(); };
      ['nom', 'tel', 'zone', 'adresse'].forEach(function (k) { var i = f.elements[k]; i.setCustomValidity(val(k) ? '' : (window.NUBDI_T || String)('Veuillez renseigner ce champ.')); i.oninput = function () { i.setCustomValidity(''); }; });
      if (!f.reportValidity()) return;
      var zoneEl = f.elements.zone, frais = N.livraison.frais(zoneEl.value), wave = f.elements.paiement.value === 'wave';
      var texte = ['Bonjour NUB DI, je souhaite passer cette commande :', '']
        .concat(lignes().map(function (x) { return x.nom + ' — ' + x.couleur + ' × ' + x.qte + ' : ' + N.argent(x.prix * x.qte); }))
        .concat(['', 'Total des sacs : ' + N.argent(sousTotal()),
          'Livraison (' + nomZone(zoneEl.value) + ') : ' + (frais ? N.argent(frais) : 'offerte'),
          'Total : ' + N.argent(sousTotal() + frais), N.livraison.politique(), '',
          'Nom et prénom : ' + val('nom'), 'Téléphone / WhatsApp : ' + val('tel'), 'Quartier et repère : ' + val('adresse'), '',
          wave ? 'Paiement : Wave.' : 'Paiement à la livraison, après inspection du sac.',
          'Merci de confirmer la disponibilité et le total avec la livraison.']).join('\n');
      var url = N.wa(texte);
      var suivi = enregistrerCommande({ lignes: N.panier.contenu(), nom: val('nom'), tel: val('tel'), email: f.elements.email ? val('email') : '', site: f.elements.site ? val('site') : '',
        zone: zoneEl.value, adresse: val('adresse'), paiement: wave ? 'wave' : 'livraison', total: sousTotal() + frais, langue: document.documentElement.lang === 'en' ? 'en' : 'fr' });
      // Sans « noopener » ici : window.open renverrait toujours null et WhatsApp s'ouvrirait deux fois. On coupe le lien juste après.
      var fen = window.open(url, '_blank');
      if (fen) fen.opener = null;
      afficherConfirmation(url, suivi);
      if (!fen) location.href = url; // fenêtre bloquée (navigateur de Facebook, Instagram…)
    });
    f.querySelector('input').focus();
  }

  function afficherConfirmation(url, suivi) {
    titre.textContent = 'Commande préparée'; dialog.dataset.vue = 'confirmation'; corps.replaceChildren();
    var box = el('div', undefined, 'confirmation');
    box.append(el('h3', 'Merci !'), el('p', 'Votre commande est prête dans WhatsApp. Envoyez le message pour la confirmer auprès de NUB DI.', 'note'));
    suivi.then(function (r) {
      if (!r || !r.numero) return;
      box.querySelector('h3').after(el('p', 'Commande n° ' + r.numero + ' enregistrée.' + (r.email ? ' Un e-mail vient de vous être envoyé.' : ''), 'commande-numero'));
    });
    var a = el('a', 'Rouvrir le message WhatsApp', 'bouton'); a.href = url; a.target = '_blank'; a.rel = 'noopener';
    // Le panier n'est vidé que si la cliente confirme l'envoi : si WhatsApp ne s'ouvre pas, sa commande n'est pas perdue.
    var envoye = bouton('J’ai envoyé le message', function () { panier = []; sauver(); fermer(); N.toast('Merci pour votre commande !'); }, 'bouton bouton-secondaire');
    box.append(a, envoye, el('p', 'Votre panier reste enregistré tant que vous n’avez pas confirmé l’envoi.', 'note'), bouton('← Retour au panier', afficherPanier, 'lien-texte')); corps.append(box);
  }

  N.panier = {
    ajouter: function (sacId, couleur, qte, opts) {
      var s = N.sac(sacId); if (!s || N.epuise(s, couleur)) return false;
      var l = panier.filter(function (x) { return x.sac === sacId && x.couleur === couleur; })[0];
      if (l) { if (l.qte >= MAX) return false; l.qte = Math.min(MAX, l.qte + (qte || 1)); }
      else panier.push({ sac: sacId, couleur: couleur, qte: qte || 1 });
      sauver(); N.pixel('AddToCart', [{ id: sacId + '|' + couleur, prix: s.prix, qte: qte || 1 }]);
      if (opts && opts.silencieux) {
        document.querySelectorAll('.panier-compteur').forEach(function (c) { c.classList.remove('saute'); void c.offsetWidth; c.classList.add('saute'); });
        if (dialog && dialog.open) afficherPanier();
      } else { afficherPanier(); ouvrir(); }
      return true;
    },
    ouvrir: function () { afficherPanier(); ouvrir(); },
    contenu: function () { return panier.slice(); }
  };

  N.quandPret(function () {
    charger();
    dialog = document.getElementById('panier'); corps = dialog.querySelector('.tiroir-corps'); titre = dialog.querySelector('h2');
    dialog.querySelector('.fermer').addEventListener('click', fermer);
    dialog.addEventListener('click', function (e) { if (e.target === dialog) fermer(); });
    document.querySelectorAll('.panier-bouton').forEach(function (b) { b.addEventListener('click', N.panier.ouvrir); });
    window.addEventListener('nub-livraison-change', function () { if (dialog.open && dialog.dataset.vue === 'panier') afficherPanier(); });
    sauver();
  });
})();
