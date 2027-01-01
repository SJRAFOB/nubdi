/* NUB DI — fonctions communes : chargement des sacs, prix, liens, menu, pixel, livraison */
(function () {
  'use strict';
  var C = window.NUBDI_CONFIG, R = window.NUBDI_RACINE || '';
  var N = window.NUBDI = window.NUBDI || {};
  N.argent = function (n) { return new Intl.NumberFormat('fr-FR').format(n).replace(/\u202f|\u00a0/g, ' ') + ' F CFA'; };

  /* ---- Source unique des sacs ----
     1. Supabase, si assets/js/config-supabase.js est rempli (sacs gérés depuis l'admin) ;
     2. sinon le catalogue de démonstration de l'admin, s'il existe sur cet appareil ;
     3. sinon assets/data/produits.json (et aussi en secours si Supabase ne répond pas). */
  function trier(sacs) {
    return sacs.filter(function (s) { return s && s.visible !== false && s.variantes && s.variantes.length; })
      .sort(function (a, b) { return (a.ordre || 0) - (b.ordre || 0); });
  }
  /* Avis clientes : seulement ceux marqués visibles ET avec l'accord de la cliente */
  function avisPublics(l) {
    return (Array.isArray(l) ? l : []).filter(function (a) { return a && a.visible !== false && a.accord === true && a.prenom && a.texte; })
      .sort(function (a, b) { return String(b.date || '').localeCompare(String(a.date || '')); });
  }
  N.avisPublics = avisPublics;
  function depuisJson() {
    return fetch(R + 'assets/data/produits.json', { cache: 'no-cache' }).then(function (r) {
      if (!r.ok) throw new Error('produits.json introuvable'); return r.json();
    }).then(function (j) { return { sacs: trier(j.sacs), avis: avisPublics(j.avis), source: 'json' }; });
  }
  /* Supabase : simple lecture par l'API REST (pas de bibliothèque à télécharger pour les visiteuses).
     La sécurité (sacs visibles seulement, avis avec accord) est faite par la RLS côté Supabase. */
  function sansVides(o) { Object.keys(o).forEach(function (k) { if (o[k] === null) delete o[k]; }); return o; }
  function lireSupabase(cfg, table, colonnes, filtres) {
    var adresse = cfg.url.replace(/\/+$/, '') + '/rest/v1/' + table + '?select=' + encodeURIComponent(colonnes) + (filtres ? '&' + filtres : '');
    return fetch(adresse, { headers: { apikey: cfg.cle, Accept: 'application/json' }, cache: 'no-cache' }).then(function (r) {
      if (!r.ok) throw new Error('Supabase ' + table + ' : ' + r.status); return r.json();
    }).then(function (l) { return (Array.isArray(l) ? l : []).map(sansVides); });
  }
  function depuisSupabase(cfg) {
    var avis = lireSupabase(cfg, 'avis', 'id,prenom,commune,texte,sac,photo,accord,visible,date', 'visible=eq.true&accord=eq.true')
      .catch(function () { return []; });
    var sacs = lireSupabase(cfg, 'sacs', 'id,nom,accroche,prix,visible,ordre,badge,contenance,ajouteLe:ajoute_le,variantes', 'visible=eq.true');
    // Horaires, fermetures et prix de livraison choisis dans l'admin ; s'ils ne répondent pas, ceux de config.js restent
    var reglages = lireSupabase(cfg, 'reglages', 'jours,ouverture,fermeture,fermetures,frais,date_livraison,option_cadeau').then(function (l) { appliquerReglages(l[0]); }).catch(function () {});
    return Promise.all([sacs, avis, reglages]).then(function (r) {
      if (!r[0].length) throw new Error('Aucun sac dans Supabase');
      return { sacs: trier(r[0]), avis: avisPublics(r[1]), source: 'supabase' };
    });
  }
  function supabaseConfigure() { var c = window.NUBDI_SUPABASE || {}; return !!(c.url && c.cle); }
  N.supabaseConfigure = supabaseConfigure;
  N.commandesEnLigne = function () { return supabaseConfigure() && window.NUBDI_SUPABASE.commandes === true; };
  N.paiementEnLigne = function () { return N.commandesEnLigne() && !!((window.NUBDI_CONFIG.paiement || {}).waveApi || {}).actif; };
  N.chargerCatalogue = function () {
    if (supabaseConfigure()) return depuisSupabase(window.NUBDI_SUPABASE).catch(function (e) { console.warn('Supabase indisponible, produits.json utilisé :', e); return depuisJson(); });
    try {
      var demo = JSON.parse(localStorage.getItem('nubdi-demo-catalogue') || 'null');
      if (demo && Array.isArray(demo.sacs) && demo.sacs.length) { appliquerReglages(demo.reglages); return Promise.resolve({ sacs: trier(demo.sacs), avis: avisPublics(demo.avis), source: 'demo' }); }
    } catch (e) {}
    return depuisJson();
  };
  /* ---- Réglages de la boutique (admin, onglet Réglages) : chaque valeur est vérifiée avant de remplacer celle de config.js ---- */
  N.options = { dateLivraison: false, cadeau: false };
  function appliquerReglages(r) {
    if (!r) return;
    var B = C.boutique, H = /^([01]\d|2[0-3]):[0-5]\d$/;
    if (Array.isArray(r.jours) && r.jours.length) B.jours = r.jours.filter(function (j) { return j >= 0 && j <= 6; });
    if (H.test(r.ouverture) && H.test(r.fermeture) && r.ouverture < r.fermeture) { B.ouverture = r.ouverture; B.fermeture = r.fermeture; }
    if (Array.isArray(r.fermetures)) B.fermetures = r.fermetures;
    Object.keys(C.livraison.frais).forEach(function (z) { var p = (r.frais || {})[z]; if (Number.isInteger(p) && p >= 0 && p <= 100000) C.livraison.frais[z] = p; });
    N.options = { dateLivraison: r.date_livraison === true, cadeau: r.option_cadeau === true };
    calculerTarifs(); domPret.then(function () { afficherTarifs(); afficherHoraires(); rafraichir(); });
  }
  /* « Du lundi au samedi, de 9 h à 16 h 30 » : le texte suit les réglages */
  function afficherHoraires() {
    var B = C.boutique, NOMS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'], l = [1, 2, 3, 4, 5, 6, 0].filter(function (j) { return B.jours.indexOf(j) !== -1; });
    var rang = function (j) { return (j + 6) % 7; }, suite = l.length > 2 && rang(l[l.length - 1]) - rang(l[0]) === l.length - 1;
    var heure = function (h) { var p = h.split(':'); return Number(p[0]) + ' h' + (p[1] === '00' ? '' : ' ' + p[1]); }, noms = l.map(function (j) { return NOMS[j]; });
    var jours = suite ? 'du ' + noms[0] + ' au ' + noms[noms.length - 1] : noms.length > 1 ? noms.slice(0, -1).join(', ') + ' et ' + noms[noms.length - 1] : noms[0];
    document.querySelectorAll('[data-horaires]').forEach(function (e) { e.textContent = jours.charAt(0).toUpperCase() + jours.slice(1) + ', de ' + heure(B.ouverture) + ' à ' + heure(B.fermeture); });
  }
  var domPret = new Promise(function (ok) { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ok); else ok(); });
  /* Les sacs se chargent une fois tout ce fichier lu : les fonctions de livraison plus bas sont alors prêtes */
  N.pret = Promise.resolve().then(function () { return N.chargerCatalogue(); }).then(function (cat) { window.NUBDI_DATA = cat; return cat; });
  /* Tant que Supabase n'est pas configuré, un lien discret mène à l'admin en mode démo (disparaît une fois Supabase rempli) */
  domPret.then(function () {
    if (supabaseConfigure()) return;
    document.querySelectorAll('.pied-legal').forEach(function (ul) {
      var li = document.createElement('li'), a = document.createElement('a');
      a.href = R + 'admin/index.html'; a.textContent = 'Espace gérante (démo)'; li.append(a); ul.append(li);
    });
  });
  N.quandPret = function (fn) {
    Promise.all([domPret, N.pret]).then(function () { fn(window.NUBDI_DATA); }).catch(function (e) {
      console.error(e);
      var m = document.getElementById('contenu');
      if (m && !m.querySelector('.erreur-chargement')) {
        var p = document.createElement('p'); p.className = 'erreur-chargement';
        p.textContent = 'La collection n’a pas pu être chargée. Vérifiez votre connexion, puis rechargez la page.';
        m.prepend(p);
      }
    });
  };
  N.sacs = function () { return (window.NUBDI_DATA || { sacs: [] }).sacs; };
  N.sac = function (id) { var l = N.sacs(); for (var i = 0; i < l.length; i++) if (l[i].id === id) return l[i]; return null; };
  N.variante = function (sac, slug) { for (var i = 0; i < sac.variantes.length; i++) if (sac.variantes[i].slug === slug) return sac.variantes[i]; return null; };
  /* Image : nom de fichier local (photos actuelles) ou adresse complète (photos ajoutées depuis l'admin : Supabase Storage, ou Cloudinary pour d'anciennes adresses) */
  N.img = function (f, mini) {
    if (/^(https?:|data:|blob:)/.test(f)) {
      if (f.indexOf('res.cloudinary.com') !== -1 && f.indexOf('/upload/') !== -1)
        return f.replace('/upload/', '/upload/c_limit,w_' + (mini ? 600 : 1200) + ',f_auto,q_auto/');
      /* Supabase Storage : l'admin envoie chaque photo en deux tailles, nom.jpg et nom-mini.jpg */
      if (mini && f.indexOf('/storage/v1/object/public/') !== -1 && /\.jpg$/.test(f)) return f.replace(/\.jpg$/, '-mini.jpg');
      return f;
    }
    return R + 'assets/img/sacs/' + (mini ? 'mini/' : '') + f + '.webp';
  };
  N.lienSac = function (id, slug) { return R + 'sac.html?modele=' + encodeURIComponent(id) + (slug ? '&couleur=' + encodeURIComponent(slug) : ''); };
  N.epuise = function (sac, couleur) {
    var v = sac.variantes.filter(function (x) { return x.nom === couleur; })[0];
    return !!(v && v.epuise) || ((C.epuises || {})[sac.id] || []).indexOf(couleur) !== -1;
  };
  /* Teinte d'une pastille : une couleur #hex, ou deux couleurs « linear-gradient(135deg,#hex 50%,#hex 50%) ». Le reste devient gris. */
  var TEINTE = /^(#[0-9a-f]{3,8}|linear-gradient\(\d{1,3}deg,\s*#[0-9a-f]{3,8} \d{1,3}%,\s*#[0-9a-f]{3,8} \d{1,3}%\))$/i;
  N.pastille = function (couleur) { return TEINTE.test(couleur) ? couleur : '#ccc'; };
  /* Carte d'un sac (accueil et suggestions), construite sans innerHTML pour éviter toute injection */
  N.messageWa = function (s, v) { return 'Bonjour NUB DI, je souhaite commander ' + s.nom + ' — ' + v.nom + ' à ' + N.argent(s.prix) + '. Est-il disponible ?'; };
  var SVG_PLUS = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path class="i-plus" d="M12 5v14M5 12h14" fill="none" stroke="currentColor" stroke-width="2"/><path class="i-fait" d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="2"/></svg>';
  var survolFin = window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  /* ---- Cartes en relief : la photo s'incline en 3D, suit la souris (ordinateur),
     le doigt ou l'inclinaison du téléphone (sans demander d'autorisation). Rien si l'appareil
     demande moins d'animations. Seuls transform et opacity bougent, pour rester fluide. ---- */
  var calme = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function borne(v) { return Math.max(-1, Math.min(1, v)); }
  N.relief = function (li, boite) {
    if (calme) return;
    li.classList.add('relief');
    var raf = 0, dernier = null;
    function poser(e, force) {
      var r = li.getBoundingClientRect(), ri = boite.getBoundingClientRect(); if (!r.width || !ri.width) return;
      var x = (e.clientX - r.left) / r.width, y = (e.clientY - ri.top) / ri.height;
      li.style.setProperty('--tx', (borne((x - .5) * 2) * force).toFixed(3));
      li.style.setProperty('--ty', (borne((Math.min(y, 1.2) - .5) * 2) * force).toFixed(3));
      li.style.setProperty('--mx', (Math.max(0, Math.min(1, x)) * 100).toFixed(1) + '%');
      li.style.setProperty('--my', (Math.max(0, Math.min(1, y)) * 100).toFixed(1) + '%');
    }
    function repos() { li.classList.remove('suit', 'appuye'); li.style.setProperty('--tx', '0'); li.style.setProperty('--ty', '0'); }
    if (survolFin) {
      li.addEventListener('pointerenter', function () { li.classList.add('suit'); });
      li.addEventListener('pointermove', function (e) {
        dernier = e; if (raf) return;
        raf = requestAnimationFrame(function () { raf = 0; if (dernier) poser(dernier, 1); });
      });
      li.addEventListener('pointerleave', function () { dernier = null; repos(); });
    } else {
      // Au doigt : la photo s'enfonce légèrement vers l'endroit touché
      boite.addEventListener('pointerdown', function (e) { if (e.pointerType === 'mouse') return; li.classList.add('suit', 'appuye'); poser(e, .7); });
      ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (t) { boite.addEventListener(t, repos); });
    }
  };
  // Téléphone : les cartes suivent doucement l'inclinaison (Android). Sur iPhone, l'autorisation
  // serait demandée : on s'en passe, l'effet au doigt suffit.
  if (!calme && !survolFin && window.DeviceOrientationEvent && typeof window.DeviceOrientationEvent.requestPermission !== 'function') {
    var base = null, rafG = 0, gx = 0, gy = 0, racine = document.documentElement;
    window.addEventListener('deviceorientation', function (e) {
      if (e.beta == null || e.gamma == null) return;
      if (!base) { base = { b: e.beta, g: e.gamma }; racine.classList.add('relief-gyro'); }
      gx = borne((e.gamma - base.g) / 22); gy = borne((e.beta - base.b) / 22);
      base.b += (e.beta - base.b) * .015; base.g += (e.gamma - base.g) * .015; // se recentre tout seul
      if (!rafG) rafG = requestAnimationFrame(function () { rafG = 0; racine.style.setProperty('--gx', gx.toFixed(3)); racine.style.setProperty('--gy', gy.toFixed(3)); });
    });
  }

  /* ---- Listes gardées sur l'appareil de la cliente seulement : sacs favoris et derniers sacs vus ---- */
  function listeLocale(cle, max) {
    function brute() { try { var l = JSON.parse(localStorage.getItem(cle) || '[]'); return Array.isArray(l) ? l : []; } catch (e) { return []; } }
    function garder(l) { try { localStorage.setItem(cle, JSON.stringify(l.slice(0, max))); } catch (e) {} }
    return {
      lire: function () { return brute().filter(function (id, i, l) { return typeof id === 'string' && l.indexOf(id) === i && N.sac(id); }); }, // un sac retiré du site disparaît de la liste
      ajouter: function (id) { garder([id].concat(brute().filter(function (x) { return x !== id; }))); },
      enlever: function (id) { garder(brute().filter(function (x) { return x !== id; })); }
    };
  }
  N.vus = listeLocale('nubdi-vus', 12);
  var favoris = listeLocale('nubdi-favoris', 100);
  N.favoris = {
    lire: favoris.lire,
    a: function (id) { return favoris.lire().indexOf(id) !== -1; },
    basculer: function (s) {
      var oui = !N.favoris.a(s.id);
      if (oui) favoris.ajouter(s.id); else favoris.enlever(s.id);
      N.toast(s.nom + (N.favoris.a(s.id) ? ' est dans vos favoris.' : ' n’est plus dans vos favoris.'));
      window.dispatchEvent(new Event('nubdi-favoris'));
    }
  };
  var SVG_COEUR = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.2a4.3 4.3 0 0 1 7.5 2.6C19.5 15.4 12 20 12 20z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/></svg>';
  N.carte = function (s, i, niveau) {
    var el = function (t, c) { var e = document.createElement(t); if (c) e.className = c; return e; };
    var li = el('li', 'carte'); li.setAttribute('data-sac', s.id);
    li.style.setProperty('--i', String(i % 4));
    var a = el('a', 'carte-lien'); a.href = N.lienSac(s.id);
    var boite = el('div', 'carte-image'), img = el('img', 'img-1'), img2 = el('img', 'img-2');
    img.loading = i < 4 ? 'eager' : 'lazy'; img.decoding = 'async';
    if (i === 0) img.setAttribute('fetchpriority', 'high');
    img2.alt = ''; img2.setAttribute('aria-hidden', 'true'); img2.decoding = 'async';
    boite.append(img, img2);

    // Étiquettes : choisie par la boutique dans l'admin, ou « Épuisé » si plus aucune couleur
    var toutEpuise = s.variantes.every(function (v) { return N.epuise(s, v.nom); });
    var etiquette = toutEpuise ? 'Épuisé' : (s.badge || '');
    if (etiquette) { var bd = el('span', 'carte-badge' + (toutEpuise ? ' carte-badge-epuise' : '')); bd.textContent = etiquette; boite.append(bd); }

    var h = el(niveau || 'h2'); h.textContent = s.nom.charAt(0) + s.nom.slice(1).toLowerCase();
    var pr = el('p', 'carte-prix'); pr.textContent = N.argent(s.prix);
    a.append(boite, h, pr); li.append(a);

    // Ajout rapide au panier, dans la couleur affichée sur la carte
    var ajout = el('button', 'carte-ajout'); ajout.type = 'button';
    var ajoutTexte = el('span', 'carte-ajout-texte');
    ajout.innerHTML = SVG_PLUS; ajout.append(ajoutTexte);
    li.append(ajout);

    // Cœur : garder le sac dans ses favoris (le même sac peut être affiché deux fois sur la page)
    var coeur = el('button', 'carte-favori'); coeur.type = 'button'; coeur.innerHTML = SVG_COEUR;
    function etatCoeur() {
      var oui = N.favoris.a(s.id); coeur.setAttribute('aria-pressed', String(oui));
      coeur.setAttribute('aria-label', oui ? 'Retirer ' + s.nom + ' des favoris' : 'Garder ' + s.nom + ' dans les favoris');
    }
    coeur.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); N.favoris.basculer(s); });
    window.addEventListener('nubdi-favoris', etatCoeur); etatCoeur();
    li.append(coeur);

    /* Pastilles : des boutons hors du lien. Un appui change la photo de la carte
       sur place, sans ouvrir la page du sac. Le lien garde ensuite la couleur choisie. */
    var n = s.variantes.length, max = n > 4 ? 3 : 4, courante = s.variantes[0];
    var cs = el('div', 'carte-couleurs'); cs.setAttribute('role', 'group');
    cs.setAttribute('aria-label', 'Couleurs de ' + s.nom + ' (' + n + ')');
    var nomCouleur = el('p', 'carte-nom-couleur'); nomCouleur.setAttribute('aria-live', 'polite');
    var boutons = [];
    function chargerSecondeVue() {
      var f = img2.getAttribute('data-f-attente');
      if (f && img2.getAttribute('data-f') !== f) { img2.src = N.img(f, true); img2.setAttribute('data-f', f); }
      if (img2.getAttribute('src')) li.classList.add('vue2');
    }
    function etatAjout() {
      var ep = N.epuise(s, courante.nom);
      ajout.disabled = ep;
      ajoutTexte.textContent = ep ? 'Épuisé' : 'Ajouter au panier';
      ajout.setAttribute('aria-label', ep ? s.nom + ' ' + courante.nom + ' épuisé' : 'Ajouter ' + s.nom + ' ' + courante.nom + ' au panier');
    }
    li.choisirCouleur = function (v, garderDansLien) {
      courante = v;
      var im = v.images[0] || { f: '', alt: '', mw: 600, mh: 600 }, im2 = v.images[1];
      if (img.getAttribute('data-f') !== im.f) {
        img.src = N.img(im.f, true); img.setAttribute('data-f', im.f);
        img.width = im.mw || 600; img.height = im.mh || 600;
      }
      img.alt = s.nom + ' — ' + v.nom + (im.alt ? ', ' + im.alt : '');
      // La seconde vue ne se charge qu'au survol, pour ne pas alourdir les téléphones
      if (im2) { img2.setAttribute('data-f-attente', im2.f); li.classList.add('a-seconde-vue'); if (li.classList.contains('survol')) chargerSecondeVue(); }
      else { img2.removeAttribute('data-f-attente'); li.classList.remove('a-seconde-vue'); }
      a.href = N.lienSac(s.id, garderDansLien ? v.slug : null);
      li.setAttribute('data-couleur', v.slug || '');
      nomCouleur.textContent = n > 1 ? v.nom + (N.epuise(s, v.nom) ? ' (épuisé)' : '') : '';
      // Quelques pastilles seulement, mais toujours celle de la couleur affichée
      var rang = s.variantes.indexOf(v);
      boutons.forEach(function (b, k) { b.setAttribute('aria-pressed', String(b._v === v)); b.hidden = rang < max ? k >= max : !(k < max - 1 || k === rang); });
      etatAjout();
    };
    N.relief(li, boite);
    if (survolFin) {
      li.addEventListener('pointerenter', function () { li.classList.add('survol'); chargerSecondeVue(); });
      li.addEventListener('pointerleave', function () { li.classList.remove('survol'); });
    }
    if (n > 1) {
      s.variantes.forEach(function (x) {
        var b = el('button', 'carte-pastille'); b.type = 'button'; b._v = x;
        b.setAttribute('aria-label', 'Voir ' + s.nom + ' en ' + x.nom); b.title = x.nom;
        var p = el('span', 'p'); p.style.background = N.pastille(x.couleur); b.append(p);
        b.addEventListener('click', function (e) {
          e.preventDefault(); e.stopPropagation();
          li.setAttribute('data-choix-manuel', '1');
          li.choisirCouleur(x, true);
          boite.classList.remove('change'); void boite.offsetWidth; boite.classList.add('change');
        });
        boutons.push(b); cs.append(b);
      });
      if (n > max) { var plus = el('a', 'carte-plus'); plus.href = N.lienSac(s.id); plus.textContent = '+' + (n - max); plus.setAttribute('aria-label', 'Voir les ' + n + ' couleurs de ' + s.nom); cs.append(plus); }
      li.append(cs, nomCouleur);
    }
    var minuteurAjout;
    ajout.addEventListener('click', function (e) {
      e.preventDefault(); e.stopPropagation();
      if (!N.panier || ajout.disabled) return;
      if (N.panier.ajouter(s.id, courante.nom, 1, { silencieux: true })) {
        li.classList.add('ajoute'); ajoutTexte.textContent = 'Ajouté';
        N.toast(s.nom + ' ' + courante.nom + ' est dans votre panier.');
        clearTimeout(minuteurAjout);
        minuteurAjout = setTimeout(function () { li.classList.remove('ajoute'); etatAjout(); }, 1800);
      } else N.toast('Quantité maximale atteinte pour ce sac.');
    });
    li.choisirCouleur(s.variantes[0], false);
    return li;
  };
  N.wa = function (texte) { return 'https://wa.me/' + C.whatsapp + '?text=' + encodeURIComponent(texte); };
  N.pixel = function (evt, items) {
    try {
      if (typeof window.fbq !== 'function') return;
      var contents = items.map(function (x) { return { id: x.id, quantity: x.qte, item_price: x.prix }; });
      window.fbq('track', evt, { content_type: 'product', content_ids: contents.map(function (x) { return x.id; }), contents: contents, currency: 'XOF',
        value: items.reduce(function (s, x) { return s + x.prix * x.qte; }, 0), num_items: items.reduce(function (s, x) { return s + x.qte; }, 0) });
    } catch (e) { /* le suivi ne doit jamais bloquer l'achat */ }
  };

  /* ---- Livraison : même règle que delivery.js du site actuel ---- */
  var L = C.livraison, cle = 'nub-di-first-visit-v1', duree = L.dureeOffreHeures * 3600 * 1000, debut = Date.now();
  // L'heure de 1re visite n'est gardée que si la promo est allumée
  if (L.offreBienvenue) try { var s = Number(localStorage.getItem(cle)); if (isFinite(s) && s > 0) debut = s; else localStorage.setItem(cle, String(debut)); } catch (e) {}
  function reste() { return L.offreBienvenue ? Math.max(0, debut + duree - Date.now()) : 0; }
  function fcfa(n) { return n.toLocaleString('fr-FR').replace(/\u202f|\u00a0/g, ' ') + ' FCFA'; }
  function chiffre(n) { return n.toLocaleString('fr-FR').replace(/\u202f|\u00a0/g, ' '); }
  var pMin, apres, tarifs;
  function calculerTarifs() {
    var prix = Object.keys(L.frais).map(function (k) { return Number(L.frais[k]) || 0; });
    var paliers = prix.filter(function (p, i) { return prix.indexOf(p) === i; }).sort(function (a, b) { return a - b; }); pMin = paliers[0];
    apres = paliers.length < 2 ? fcfa(pMin) : paliers.length > 4 ? 'de ' + chiffre(pMin) + ' à ' + fcfa(paliers[paliers.length - 1]) + ' selon la commune'
      : paliers.slice(0, -1).map(chiffre).join(', ') + ' ou ' + fcfa(paliers[paliers.length - 1]) + ' selon la commune';
    tarifs = 'Livraison : ' + apres;
  }
  calculerTarifs();
  N.livraison = {
    reste: reste,
    offreActive: function () { return reste() > 0; },
    politique: function () { return reste() > 0 ? 'Livraison gratuite à Abidjan et Grand-Bassam pendant votre offre de bienvenue.' : tarifs + '.'; },
    frais: function (zone) { return reste() > 0 ? 0 : (L.frais[zone] || 0); }
  };
  /* Commune choisie par la cliente (fiche sac ou panier), gardée sur son appareil seulement */
  var CLE_COMMUNE = 'nubdi-commune';
  N.commune = {
    lire: function () { try { var z = localStorage.getItem(CLE_COMMUNE) || ''; return L.zones.some(function (x) { return x.id === z; }) ? z : ''; } catch (e) { return ''; } },
    garder: function (z) { try { if (z) localStorage.setItem(CLE_COMMUNE, z); else localStorage.removeItem(CLE_COMMUNE); } catch (e) {} }
  };
  var actif = reste() > 0;
  function rafraichir() {
    var ms = reste(), sec = Math.ceil(ms / 1000);
    var t = [Math.floor(sec / 3600), Math.floor(sec / 60) % 60, sec % 60].map(function (n) { return String(n).padStart(2, '0'); }).join(':');
    var txt = ms > 0 ? 'Commandez maintenant : livraison gratuite à Abidjan et Grand-Bassam · Il vous reste ' + t + ' · Après : ' + apres
                     : tarifs + ' · Paiement à la livraison';
    document.querySelectorAll('[data-bandeau]').forEach(function (n) { n.textContent = txt; });
    document.querySelectorAll('[data-politique]').forEach(function (n) { n.textContent = N.livraison.politique(); });
    if (actif !== (ms > 0)) { actif = ms > 0; window.dispatchEvent(new Event('nub-livraison-change')); }
  }
  N.livraison.rafraichir = rafraichir;
  // Page Livraison : liste des prix par commune, tirée des réglages (toujours à jour)
  function afficherTarifs() { document.querySelectorAll('[data-tarifs-communes]').forEach(function (ul) {
    ul.replaceChildren();
    L.zones.forEach(function (z) {
      var li = document.createElement('li'), n = document.createElement('span'), p = document.createElement('strong');
      n.textContent = z.libelle; p.textContent = N.argent(Number(L.frais[z.id]) || 0);
      if (L.frais[z.id] > pMin) li.className = 'loin';
      li.append(n, p); ul.append(li);
    });
  }); }
  afficherTarifs();
  window.addEventListener('storage', function (e) { if (e.key === cle && Number(e.newValue) > 0) { debut = Number(e.newValue); rafraichir(); } });

  /* ---- Toast ---- */
  var toastTimer;
  N.toast = function (msg) {
    var t = document.querySelector('.toast');
    if (!t) { t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
    t.textContent = msg; t.hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(function () { t.hidden = true; }, 2600);
  };

  document.addEventListener('DOMContentLoaded', function () {
    rafraichir(); setInterval(rafraichir, 1000);
    /* Menu mobile */
    var entete = document.querySelector('.entete'), bouton = document.querySelector('.menu-bouton');
    if (entete && bouton) {
      entete.classList.add('menu-mobile-ferme'); document.documentElement.classList.add('menu-pret');
      bouton.addEventListener('click', function () {
        var ferme = entete.classList.toggle('menu-mobile-ferme');
        bouton.setAttribute('aria-expanded', String(!ferme));
      });
      document.querySelectorAll('.menu a').forEach(function (a) { a.addEventListener('click', function () { entete.classList.add('menu-mobile-ferme'); bouton.setAttribute('aria-expanded', 'false'); }); });
    }
    /* Réseaux sociaux (affichés seulement si renseignés dans config.js) */
    document.querySelectorAll('[data-reseau]').forEach(function (a) {
      var url = (C.reseaux || {})[a.getAttribute('data-reseau')];
      if (url) { a.href = url; a.parentElement.hidden = false; }
    });
    /* Année du pied de page */
    document.querySelectorAll('[data-annee]').forEach(function (e) { e.textContent = String(new Date().getFullYear()); });
    /* Lien WhatsApp général */
    document.querySelectorAll('[data-wa-general]').forEach(function (a) { a.href = N.wa('Bonjour NUB DI, '); });
  });
  N.quandPret(function (cat) {
    /* Menu « Les modèles » construit depuis les données */
    document.querySelectorAll('[data-menu-modeles]').forEach(function (ul) {
      ul.replaceChildren();
      cat.sacs.forEach(function (s) { var li = document.createElement('li'), a = document.createElement('a'); a.href = N.lienSac(s.id); a.textContent = s.nom.charAt(0) + s.nom.slice(1).toLowerCase(); li.append(a); ul.append(li); });
    });
    if (cat.source === 'demo') {
      var b = document.createElement('p'); b.className = 'bandeau-demo';
      b.textContent = 'Aperçu de démonstration : les changements faits dans l’admin sont visibles seulement sur cet appareil.';
      document.body.prepend(b);
    }
  });
  /* Application installable (PWA) : le service worker garde le site disponible même avec une connexion faible */
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    window.addEventListener('load', function () { navigator.serviceWorker.register(R + 'sw.js').catch(function () {}); });
  }
})();
