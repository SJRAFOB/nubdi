/* NUB DI — administration (PWA, mobile d'abord).
   Deux modes :
   - Supabase : connexion avec le compte admin (Supabase Auth), sacs et avis dans la base Postgres,
     photos dans Supabase Storage. Activé dès que assets/js/config-supabase.js est rempli.
   - Démonstration : tant que Supabase n'est pas configuré. Les changements restent sur cet appareil
     (localStorage) et ne sont jamais publiés. Sert à essayer l'outil. */
import { afficherAccueil, afficherReglages, noterCommande, pucesStock, imageStatut } from './outils.js';
import { messagesPrets } from './calculs.js';

const R = '../';
const CFG = window.NUBDI_CONFIG || {};
const SB = window.NUBDI_SUPABASE || {};
/* Bibliothèque officielle supabase-js, version fixée, chargée depuis le CDN jsDelivr seulement si Supabase est configuré */
const COMMANDES_ACTIVES = SB.commandes === true;   // commandes enregistrées et e-mails automatiques (README, étape 7)
const SUPABASE_JS = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.121.0/+esm';
const CONFIGURE = !!(SB.url && SB.cle);
const BUCKET = SB.bucketPhotos || 'photos';
const FAMILLES = CFG.familles || [];
const CLE_DEMO = 'nubdi-demo-catalogue';

/* ---------- Petits outils ---------- */
const $ = (s, r = document) => r.querySelector(s);
function el(tag, attrs = {}, ...enfants) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === 'class') e.className = v;
    else if (k === 'text') e.textContent = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k in e && typeof v !== 'string') e[k] = v;
    else e.setAttribute(k, v === true ? '' : v);
  }
  for (const c of enfants.flat()) if (c != null && c !== false) e.append(c);
  return e;
}
const argent = n => new Intl.NumberFormat('fr-FR').format(n).replace(/\u202f|\u00a0/g, ' ') + ' F CFA';
const slug = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
const copie = x => JSON.parse(JSON.stringify(x));
const parOrdre = (a, b) => (a.ordre || 0) - (b.ordre || 0);
const parDate = (a, b) => String(b.date || '').localeCompare(String(a.date || ''));
const aujourdhui = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
function imgSrc(f, mini) {
  if (/^(https?:|data:|blob:)/.test(f)) {
    if (f.includes('res.cloudinary.com') && f.includes('/upload/')) return f.replace('/upload/', `/upload/c_limit,w_${mini ? 300 : 900},f_auto,q_auto/`);
    if (mini && f.includes('/storage/v1/object/public/') && f.endsWith('.jpg')) return f.replace(/\.jpg$/, '-mini.jpg');
    return f;
  }
  return `${R}assets/img/sacs/${mini ? 'mini/' : ''}${f}.webp`;
}
const tailleMini = (w, h) => { const k = Math.min(1, 600 / Math.max(w, h)); return { mw: Math.round(w * k), mh: Math.round(h * k) }; };
let toastMinuteur;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.hidden = false; clearTimeout(toastMinuteur); toastMinuteur = setTimeout(() => { t.hidden = true; }, 3200); }
function occupe(msg) { $('#occupe-texte').textContent = msg || 'Un instant…'; $('#occupe').hidden = !msg; }
function messageErreur(e) {
  const c = String((e && e.code) || ''), m = String((e && e.message) || ''), st = String((e && (e.status || e.statusCode)) || '');
  if (c === 'invalid_credentials' || /invalid login/i.test(m)) return 'Adresse e-mail ou mot de passe incorrect.';
  if (c === 'email_not_confirmed') return 'Cette adresse e-mail n’est pas encore confirmée (voir README, étape 3).';
  if (c.includes('rate_limit') || st === '429') return 'Trop d’essais. Patientez quelques minutes avant de réessayer.';
  if (c === 'same_password') return 'Choisissez un mot de passe différent de l’ancien.';
  if (c === 'weak_password') return 'Mot de passe trop faible : 12 caractères ou plus, avec des lettres et des chiffres.';
  if (/failed to fetch|networkerror|load failed/i.test(m)) return 'Pas de connexion internet. Réessayez quand le réseau revient.';
  if (c === '42501' || /row-level security|permission denied/i.test(m) || st === '403') return 'Ce compte n’a pas le droit de modifier la boutique (voir README, étape 3).';
  if (c === '23514' || c === '22001') return 'Une valeur n’est pas acceptée (texte trop long, prix ou identifiant incorrect).';
  if (e && e.name === 'QuotaExceededError') return 'Mémoire de démonstration pleine : retirez des photos ajoutées en démo.';
  return (e && e.message) || 'Une erreur est survenue.';
}

/* Réduit une photo avant l'envoi (plus rapide sur réseau mobile, moins de stockage) */
async function reduire(fichier, max, qualite) {
  const url = URL.createObjectURL(fichier);
  try {
    const img = await new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ko(new Error('Format de photo non lu par ce navigateur.')); i.src = url; });
    const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.round(img.naturalWidth * k), h = Math.round(img.naturalHeight * k);
    const c = el('canvas', { width: w, height: h }); c.getContext('2d').drawImage(img, 0, 0, w, h);
    const blob = await new Promise(ok => c.toBlob(ok, 'image/jpeg', qualite));
    return { blob, w, h, canvas: c };
  } finally { URL.revokeObjectURL(url); }
}

/* ---------- Questions dans la page (confirm et alert sont bloqués dans certains cadres, dont l'aperçu) ---------- */
function boite(texte, avecAnnuler) {
  return new Promise(ok => {
    const d = el('dialog', { class: 'question' });
    if (typeof d.showModal !== 'function') return ok(avecAnnuler ? window.confirm(texte) : (window.alert(texte), true));
    const fin = v => { d.close(); d.remove(); ok(v); };
    d.append(el('p', { text: texte }), el('div', { class: 'question-boutons' },
      avecAnnuler ? el('button', { type: 'button', class: 'btn btn-secondaire', text: 'Annuler', onclick: () => fin(false) }) : null,
      el('button', { type: 'button', class: 'btn', text: avecAnnuler ? 'Confirmer' : 'D’accord', onclick: () => fin(true) })));
    d.addEventListener('cancel', e => { e.preventDefault(); fin(false); });
    document.body.append(d); d.showModal(); d.querySelector('.question-boutons .btn:last-child').focus();
  });
}
const demander = texte => boite(texte, true);
const informer = texte => boite(texte, false);

/* ---------- Stockage : démonstration ---------- */
class StockageDemo {
  demo = true;
  lire() { try { return JSON.parse(localStorage.getItem(CLE_DEMO) || 'null'); } catch { return null; } }
  ecrire(d) { localStorage.setItem(CLE_DEMO, JSON.stringify(d)); }
  async lister() {
    let d = this.lire();
    if (!d) { const j = await chargerCatalogueDuSite(); d = { sacs: j.sacs }; this.ecrire(d); }
    return d.sacs.slice().sort(parOrdre);
  }
  async enregistrer(sac) { const d = this.lire() || { sacs: [] }; const i = d.sacs.findIndex(s => s.id === sac.id); if (i === -1) d.sacs.push(sac); else d.sacs[i] = sac; this.ecrire(d); }
  async supprimer(id) { const d = this.lire() || { sacs: [] }; d.sacs = d.sacs.filter(s => s.id !== id); this.ecrire(d); }
  async importer(sacs) { const d = this.lire() || { sacs: [] }; sacs.forEach(s => { const i = d.sacs.findIndex(x => x.id === s.id); if (i === -1) d.sacs.push(s); else d.sacs[i] = s; }); this.ecrire(d); }
  async envoyerPhoto(fichier) {
    const r = await reduire(fichier, 900, 0.72);
    return { f: r.canvas.toDataURL('image/jpeg', 0.72), w: r.w, h: r.h, ...tailleMini(r.w, r.h) };
  }
  async listerAvis() { const d = this.lire() || {}; return (d.avis || []).slice().sort(parDate); }
  async enregistrerAvis(a) {
    const d = this.lire() || { sacs: [] }; d.avis = d.avis || [];
    if (!a.id) a.id = 'avis-' + Date.now().toString(36);
    const i = d.avis.findIndex(x => x.id === a.id); if (i === -1) d.avis.push(a); else d.avis[i] = a; this.ecrire(d);
  }
  async supprimerAvis(id) { const d = this.lire() || { sacs: [] }; d.avis = (d.avis || []).filter(x => x.id !== id); this.ecrire(d); }
  /* Démo : des commandes d'exemple, clairement fausses, pour essayer l'écran. Aucun e-mail ne part. */
  async listerCommandes() {
    const d = this.lire() || { sacs: [] };
    if (!d.commandes) {
      const l = (d.sacs || []).filter(s => s.variantes[0]).slice(0, 2).map(s => ({ sac: s.id, nom: s.nom, couleur: s.variantes[0].nom, qte: 1, prix: s.prix }));
      const faire = (numero, statut, lignes, email, heures) => { const sous_total = lignes.reduce((t, x) => t + x.prix * x.qte, 0); return { id: 'exemple-' + numero, numero, statut, cree_le: new Date(Date.now() - heures * 3600000).toISOString(), nom: 'Cliente d’exemple', telephone: '+225 00 00 00 00 00', email, commune: 'Cocody', adresse: 'Adresse d’exemple', lignes, sous_total, livraison: 1500, total: sous_total + 1500, paiement: 'livraison', emails: email ? { boutique: true, recue: true } : { boutique: true } }; };
      d.commandes = l.length ? [faire(1002, 'nouvelle', l, 'cliente@exemple.com', 1), { ...faire(1003, 'nouvelle', l.slice(-1), 'cliente@exemple.com', 0.2), paiement: 'wave', paiement_statut: 'paye', wave_transaction: 'EXEMPLE' }, faire(1001, 'nouvelle', l.slice(0, 1), null, 26)] : [];
      this.ecrire(d);
    }
    return d.commandes.slice().sort((a, b) => b.numero - a.numero);
  }
  async statutCommande(c, statut) {
    const d = this.lire(), x = d.commandes.find(y => y.id === c.id); x.statut = statut;
    if (statut === 'confirmee' && x.email) x.emails.confirmee = true;
    this.ecrire(d); return {};
  }
  async supprimerCommande(id) { const d = this.lire(); d.commandes = d.commandes.filter(x => x.id !== id); this.ecrire(d); }
  async basculerStock(id, slugCouleur, epuise) { const d = this.lire(), v = d.sacs.find(s => s.id === id).variantes.find(x => x.slug === slugCouleur); v.epuise = epuise; this.ecrire(d); }
  async ajouterCommande(c) {
    await this.listerCommandes(); const d = this.lire(), numero = Math.max(1000, ...d.commandes.map(x => x.numero)) + 1;
    const n = { ...c, id: 'carnet-' + numero, numero, origine: 'boutique', cree_le: new Date().toISOString(), emails: {} }; d.commandes.push(n); this.ecrire(d); return n;
  }
  async purgerCommandes() {}
  async lireReglages() { return (this.lire() || {}).reglages || null; }
  async enregistrerReglages(r) { const d = this.lire() || { sacs: [] }; d.reglages = r; this.ecrire(d); }
  reinitialiser() { localStorage.removeItem(CLE_DEMO); }
}

/* ---------- Stockage : Supabase (base Postgres + Auth + Storage) ---------- */
const COLONNES_SAC = 'id,nom,accroche,prix,visible,ordre,badge,contenance,ajouteLe:ajoute_le,variantes';
const sansVides = o => { for (const k of Object.keys(o)) if (o[k] === null) delete o[k]; return o; };
/* Une seule fonction décide ce qui part dans la base : aucun autre champ ne peut être envoyé */
const donneesSac = s => ({
  id: s.id, nom: s.nom, accroche: s.accroche || null, prix: Math.round(Number(s.prix) || 0), visible: s.visible !== false,
  ordre: Math.round(Number(s.ordre) || 0), badge: s.badge || null, contenance: s.contenance || null,
  ajoute_le: /^\d{4}-\d{2}-\d{2}$/.test(s.ajouteLe || '') ? s.ajouteLe : null, variantes: copie(s.variantes || [])
});
const ligneAvis = a => ({
  id: a.id, prenom: a.prenom, commune: a.commune || null, texte: a.texte, sac: a.sac || null,
  photo: a.photo || null, accord: a.accord === true, visible: a.visible !== false, date: a.date || aujourdhui()
});
const verifier = ({ data, error }) => { if (error) throw error; return data; };
class StockageSupabase {
  demo = false;
  async demarrer() {
    const { createClient } = await import(SUPABASE_JS);
    this.sb = createClient(SB.url.replace(/\/+$/, ''), SB.cle, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storageKey: 'nubdi-admin-session' } });
  }
  /* cb(utilisateur ou null, evenement). On ne réagit qu'aux vrais changements, pas au simple rafraîchissement du jeton. */
  surConnexion(cb) {
    let dernier, recup = /type=recovery/.test(location.hash + location.search);   // arrivée par le lien « mot de passe oublié »
    this.sb.auth.onAuthStateChange((ev, session) => {
      const u = session ? session.user : null, id = u ? u.id : null;
      if (u && (ev === 'PASSWORD_RECOVERY' || recup)) { recup = false; dernier = id; setTimeout(() => cb(u, 'PASSWORD_RECOVERY'), 0); return; }
      if (!['INITIAL_SESSION', 'SIGNED_IN', 'SIGNED_OUT'].includes(ev) || id === dernier) return;
      dernier = id; setTimeout(() => cb(u, ev), 0);   // hors du rappel, comme le conseille Supabase
    });
  }
  async connecter(email, mdp) { verifier(await this.sb.auth.signInWithPassword({ email, password: mdp })); }
  deconnecter() { return this.sb.auth.signOut(); }
  async motDePasseOublie(email) { verifier(await this.sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname })); }
  /* Avec « actuel » (changement depuis Réglages) : on vérifie d'abord l'ancien mot de passe, au cas où le téléphone serait resté ouvert.
     Les autres appareils connectés à ce compte sont ensuite déconnectés. */
  async changerMotDePasse(mdp, actuel) {
    if (actuel !== undefined) { const { user } = verifier(await this.sb.auth.getUser()); await this.connecter(user.email, actuel); }
    verifier(await this.sb.auth.updateUser({ password: mdp }));
    try { await this.sb.auth.signOut({ scope: 'others' }); } catch { /* le mot de passe est déjà changé */ }
  }
  async estAdmin() { return verifier(await this.sb.rpc('est_admin')) === true; }
  async lister() { return verifier(await this.sb.from('sacs').select(COLONNES_SAC).order('ordre')).map(sansVides).sort(parOrdre); }
  async enregistrer(sac) { verifier(await this.sb.from('sacs').upsert(donneesSac(sac), { onConflict: 'id' })); }
  async supprimer(id) { verifier(await this.sb.from('sacs').delete().eq('id', id)); }
  async importer(sacs) { verifier(await this.sb.from('sacs').upsert(sacs.map(donneesSac), { onConflict: 'id' })); }
  async listerAvis() { return verifier(await this.sb.from('avis').select('id,prenom,commune,texte,sac,photo,accord,visible,date')).map(sansVides).sort(parDate); }
  async enregistrerAvis(a) {
    if (!a.id) a.id = 'avis-' + (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36));
    verifier(await this.sb.from('avis').upsert(ligneAvis(a), { onConflict: 'id' }));
  }
  async supprimerAvis(id) { verifier(await this.sb.from('avis').delete().eq('id', id)); }
  /* Stock rapide : on relit les couleurs juste avant, pour ne pas écraser un changement fait sur un autre téléphone */
  async basculerStock(id, slugCouleur, epuise) {
    const [l] = verifier(await this.sb.from('sacs').select('variantes').eq('id', id)), v = l && l.variantes.find(x => x.slug === slugCouleur);
    if (!v) throw new Error('Cette couleur a changé entre-temps. Rouvrez la liste des sacs.');
    v.epuise = epuise;
    if (!verifier(await this.sb.from('sacs').update({ variantes: l.variantes, modifie_le: new Date().toISOString() }).eq('id', id).select('id')).length) throw new Error('Le stock n’a pas été changé. Reconnectez-vous, puis réessayez.');
  }
  /* Carnet : commandes notées par la boutique. Elles ne déclenchent aucun e-mail. */
  async ajouterCommande(c) { return verifier(await this.sb.from('commandes').insert({ ...c, id: crypto.randomUUID(), origine: 'boutique' }).select('id,numero').single()); }
  /* Les commandes de plus de 12 mois sont effacées, comme promis dans la page Confidentialité */
  async purgerCommandes() { const d = new Date(); d.setMonth(d.getMonth() - 12); verifier(await this.sb.from('commandes').delete().lt('cree_le', d.toISOString())); }
  async lireReglages() { return verifier(await this.sb.from('reglages').select('jours,ouverture,fermeture,fermetures,frais,date_livraison,option_cadeau').maybeSingle()); }
  async enregistrerReglages(r) { if (!verifier(await this.sb.from('reglages').update({ ...r, modifie_le: new Date().toISOString() }).eq('id', true).select('id')).length) throw new Error('Les réglages n’ont pas été enregistrés. Reconnectez-vous, puis réessayez.'); }
  async listerCommandes() {
    return verifier(await this.sb.from('commandes').select('id,numero,cree_le,statut,nom,telephone,email,commune,adresse,lignes,sous_total,livraison,total,paiement,paiement_statut,wave_transaction,emails,origine,note,cadeau').order('cree_le', { ascending: false }).limit(300));
  }
  /* Le statut passe par la fonction serveur : c'est elle qui envoie l'e-mail de confirmation */
  async appelCommande(corps) {
    const { data, error } = await this.sb.functions.invoke('commandes', { body: { action: 'statut', ...corps } });
    if (!error) return data || {};
    let m = ''; try { m = (await error.context.json()).erreur; } catch { /* pas de détail */ }
    throw new Error(m || 'La commande n’a pas pu être modifiée. Vérifiez la connexion, puis réessayez.');
  }
  async statutCommande(c, statut) {
    if (c.origine !== 'boutique') return this.appelCommande({ id: c.id, statut });
    if (!verifier(await this.sb.from('commandes').update({ statut, modifie_le: new Date().toISOString() }).eq('id', c.id).select('id')).length) throw new Error('La commande n’a pas été modifiée. Reconnectez-vous, puis réessayez.');
    return {};
  }
  verifierPaiement(c) { return this.appelCommande({ id: c.id, verifier: true }); }
  renvoyerConfirmation(c) { return this.appelCommande({ id: c.id, renvoyer: true }); }
  async supprimerCommande(id) { verifier(await this.sb.from('commandes').delete().eq('id', id)); }
  /* Chaque photo part en deux tailles : nom.jpg (1 600 px) et nom-mini.jpg (600 px, pour les cartes) */
  async envoyerPhoto(fichier) {
    let grand, mini;
    try { grand = await reduire(fichier, 1600, 0.85); mini = await reduire(fichier, 600, 0.8); }
    catch { throw new Error('Ce format de photo n’est pas lu par ce navigateur. Choisissez une photo JPG ou PNG (sur iPhone : Réglages → Appareil photo → Formats → Le plus compatible).'); }
    const d = new Date(), nom = `sacs/${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}/${crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2)}`;
    const opts = { contentType: 'image/jpeg', cacheControl: '31536000', upsert: false };
    const st = this.sb.storage.from(BUCKET);
    verifier(await st.upload(nom + '.jpg', grand.blob, opts));
    verifier(await st.upload(nom + '-mini.jpg', mini.blob, opts));
    const f = st.getPublicUrl(nom + '.jpg').data.publicUrl;
    return { f, w: grand.w, h: grand.h, ...tailleMini(grand.w, grand.h) };
  }
}

async function chargerCatalogueDuSite() {
  const r = await fetch(R + 'assets/data/produits.json', { cache: 'no-cache' });
  if (!r.ok) throw new Error('Fichier assets/data/produits.json introuvable.');
  return r.json();
}

/* ---------- Application ---------- */
let S = null;          // stockage actif
let sacs = [];         // liste chargée
let modifie = false;   // modifications non enregistrées dans l'éditeur
const app = $('#app');
function marquer(oui) { modifie = oui; if (oui) app.dataset.modifie = '1'; else delete app.dataset.modifie; }
window.addEventListener('beforeunload', e => { if (modifie) { e.preventDefault(); e.returnValue = ''; } });

function vue(...enfants) { app.replaceChildren(...enfants.flat().filter(Boolean)); window.scrollTo(0, 0); }

/* Onglets de l'en-tête : cachés tant qu'on n'est pas connecté */
function onglet(nom) {
  $('#onglets').hidden = !nom;
  document.querySelectorAll('[data-onglet]').forEach(b => { if (b.dataset.onglet === nom) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
}
document.querySelectorAll('[data-onglet]').forEach(b => b.addEventListener('click', async () => {
  if (modifie && !await demander('Quitter sans enregistrer ?')) return;
  marquer(false);
  ({ accueil: afficherAccueil, commandes: () => afficherCommandes(), sacs: chargerListe, avis: afficherAvis, reglages: afficherReglages })[b.dataset.onglet]();
}));
$('#annee').textContent = new Date().getFullYear();

async function demarrer() {
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) navigator.serviceWorker.register('sw.js').catch(() => {});
  if (!CONFIGURE) return ecranConfiguration();
  S = new StockageSupabase();
  try { await S.demarrer(); }
  catch (e) { console.error(e); return vue(el('section', { class: 'carte-info' }, el('h1', { text: 'Connexion impossible' }), el('p', { text: 'Supabase n’a pas pu se charger. Vérifiez la connexion internet, puis rouvrez l’application.' }), el('button', { class: 'btn', text: 'Réessayer', onclick: () => location.reload() }))); }
  S.surConnexion(async (u, ev) => {
    $('#deconnexion').hidden = !u; onglet(null);
    if (!u) return ecranConnexion();
    if (ev === 'PASSWORD_RECOVERY') return ecranNouveauMotDePasse();
    occupe('Vérification du compte…');
    try {
      if (!(await S.estAdmin())) {
        occupe();
        return vue(el('section', { class: 'carte-info' }, el('h1', { text: 'Compte non autorisé' }),
          el('p', { text: 'Ce compte est bien connecté, mais il n’est pas encore déclaré comme administrateur de la boutique.' }),
          el('p', { text: 'Identifiant à déclarer (README, étape 3) :' }), el('code', { class: 'uid', text: u.email || u.id }),
          el('button', { class: 'btn btn-secondaire', text: 'Se déconnecter', onclick: () => S.deconnecter() })));
      }
      if (location.hash === '#mot-de-passe') return ecranNouveauMotDePasse(true);   // lien donné à une nouvelle gérante
      await afficherAccueil();
    } catch (e) { occupe(); toast(messageErreur(e)); ecranConnexion(); }
  });
}

function ecranConfiguration() {
  vue(el('section', { class: 'carte-info' },
    el('h1', { text: 'Bienvenue dans l’administration NUB DI' }),
    el('p', { text: 'Supabase n’est pas encore configuré : la connexion et la publication en ligne ne sont pas actives.' }),
    el('p', { text: 'Pour l’activer, suivez le README (étapes 1 à 4), puis remplissez assets/js/config-supabase.js.' }),
    el('p', { text: 'En attendant, le mode démonstration permet d’essayer l’outil. Les changements restent sur cet appareil et ne sont pas publiés.' }),
    el('button', { class: 'btn', text: 'Voir en démo', onclick: async () => { S = new StockageDemo(); $('#badge-demo').hidden = false; $('#bandeau-demo').hidden = false; await afficherAccueil(); } })));
}

function ecranConnexion() {
  occupe();
  const email = el('input', { type: 'email', id: 'email', autocomplete: 'username', required: true, inputmode: 'email' });
  const mdp = el('input', { type: 'password', id: 'mdp', autocomplete: 'current-password', required: true });
  const erreur = el('p', { class: 'erreur', role: 'alert' });
  vue(el('form', { class: 'carte-info connexion', novalidate: true, onsubmit: async e => {
      e.preventDefault(); erreur.textContent = '';
      if (!email.value || !mdp.value) { erreur.textContent = 'Remplissez l’e-mail et le mot de passe.'; return; }
      occupe('Connexion…');
      try { await S.connecter(email.value.trim(), mdp.value); } catch (er) { occupe(); erreur.textContent = messageErreur(er); }
    } },
    el('h1', { text: 'Connexion' }),
    el('label', { for: 'email', text: 'Adresse e-mail' }), email,
    el('label', { for: 'mdp', text: 'Mot de passe' }), mdp,
    erreur,
    el('button', { class: 'btn', type: 'submit', text: 'Se connecter' }),
    el('button', { class: 'btn-lien', type: 'button', text: 'Mot de passe oublié ?', onclick: async () => {
      if (!email.value) { erreur.textContent = 'Écrivez d’abord votre adresse e-mail.'; return; }
      try { await S.motDePasseOublie(email.value.trim()); toast('E-mail de réinitialisation envoyé.'); } catch (er) { erreur.textContent = messageErreur(er); }
    } })));
  email.focus();
}
/* Après le lien « mot de passe oublié » reçu par e-mail, ou depuis Réglages (il faut alors l'ancien mot de passe) */
function ecranNouveauMotDePasse(avecActuel) {
  occupe(); marquer(false); onglet(null);
  const champMdp = (id, auto) => el('input', { type: 'password', id, autocomplete: auto, required: true });
  const actuel = champMdp('mdp-actuel', 'current-password'), confirmation = champMdp('mdp-confirmation', 'new-password');
  const mdp = el('input', { type: 'password', id: 'nouveau-mdp', autocomplete: 'new-password', required: true, minlength: 12 });
  const erreur = el('p', { class: 'erreur', role: 'alert' });
  vue(el('form', { class: 'carte-info connexion', novalidate: true, onsubmit: async e => {
      e.preventDefault(); erreur.textContent = '';
      if (mdp.value.length < 12) { erreur.textContent = 'Choisissez au moins 12 caractères.'; return; }
      if (mdp.value !== confirmation.value) { erreur.textContent = 'Les deux nouveaux mots de passe sont différents.'; return; }
      occupe('Enregistrement…');
      try { await S.changerMotDePasse(mdp.value, avecActuel ? actuel.value : undefined); occupe(); toast('Mot de passe changé.'); history.replaceState(null, '', location.pathname); await chargerListeSiAdmin(); }
      catch (er) { occupe(); erreur.textContent = er && er.code === 'invalid_credentials' ? 'Le mot de passe actuel est incorrect.' : messageErreur(er); }
    } },
    el('h1', { text: 'Nouveau mot de passe' }),
    avecActuel ? [el('label', { for: 'mdp-actuel', text: 'Mot de passe actuel' }), actuel] : null,
    el('label', { for: 'nouveau-mdp', text: 'Nouveau mot de passe (12 caractères ou plus)' }), mdp,
    el('label', { for: 'mdp-confirmation', text: 'Le nouveau mot de passe, encore une fois' }), confirmation,
    erreur, el('button', { class: 'btn', type: 'submit', text: 'Enregistrer le mot de passe' }),
    avecActuel ? el('button', { class: 'btn-lien', type: 'button', text: 'Plus tard', onclick: () => { history.replaceState(null, '', location.pathname); afficherAccueil(); } }) : null));
  (avecActuel ? actuel : mdp).focus();
}
async function chargerListeSiAdmin() {
  try { if (await S.estAdmin()) return afficherAccueil(); } catch (e) { toast(messageErreur(e)); }
  ecranConnexion();
}
$('#deconnexion').addEventListener('click', async () => { if (!modifie || await demander('Quitter sans enregistrer ?')) { modifie = false; S && S.deconnecter && S.deconnecter(); } });

/* ---------- Liste des sacs ---------- */
async function actualiserSacs() { try { sacs = await S.lister(); } catch (e) { toast(messageErreur(e)); sacs = []; } }
async function chargerListe() {
  occupe('Chargement des sacs…'); await actualiserSacs(); occupe(); afficherListe();
}

let stockRapide = false;   // liste des sacs : montrer les couleurs à toucher
function afficherListe(filtre = '', stock = stockRapide) {
  marquer(false); onglet('sacs'); stockRapide = stock;
  const recherche = el('input', { type: 'search', placeholder: 'Rechercher un sac', 'aria-label': 'Rechercher un sac', value: filtre });
  const ul = el('ul', { class: 'liste-sacs' });
  const remplir = () => {
    const q = slug(recherche.value);
    ul.replaceChildren(...sacs.filter(s => !q || slug(s.nom).includes(q)).map((s, i) => ligneSac(s)));
    if (!ul.children.length) ul.append(el('li', { class: 'vide', text: sacs.length ? 'Aucun sac ne correspond.' : 'Aucun sac pour l’instant. Importez les sacs du site (Outils) ou ajoutez-en un.' }));
  };
  recherche.addEventListener('input', remplir);
  remplir();
  const bascule = el('button', { type: 'button', class: 'puce bascule-stock', 'aria-pressed': String(stockRapide), text: 'Stock rapide', onclick: () => afficherListe(recherche.value, !stockRapide) });
  vue(
    el('div', { class: 'tete-liste' }, el('h1', { text: `Mes sacs (${sacs.length})` }), el('button', { class: 'btn', text: '+ Ajouter un sac', onclick: () => editer(null) })),
    S.demo ? el('p', { class: 'note-demo', text: 'Les changements restent dans ce navigateur. Ouvrez le site dans ce même navigateur pour les voir.' }) : null,
    el('div', { class: 'recherche-stock' }, recherche, bascule),
    stockRapide ? el('p', { class: 'aide', text: 'Touchez une couleur pour la marquer épuisée, touchez encore pour la remettre en vente. Le site change tout de suite.' }) : null,
    ul,
    el('details', { class: 'outils' }, el('summary', { text: 'Outils' }),
      // Seulement quand la liste est vide : sinon l'import remplacerait les vrais prix par ceux de départ
      sacs.length ? null : el('button', { class: 'btn btn-secondaire', text: 'Importer les sacs de départ', onclick: importer }),
      sacs.length ? null : el('p', { class: 'aide', text: 'Copie les 15 sacs de assets/data/produits.json.' }),
      el('button', { class: 'btn btn-secondaire', text: 'Télécharger une sauvegarde', onclick: exporter }),
      el('p', { class: 'aide', text: 'Fichier produits.json avec tous les sacs et les avis. Peut remplacer assets/data/produits.json sur le site.' }),
      el('a', { class: 'btn btn-secondaire', href: R + 'index.html', text: 'Voir le site' }),
      S.demo ? el('button', { class: 'btn btn-danger', text: 'Effacer la démonstration', onclick: async () => { if (await demander('Revenir aux sacs de départ sur cet appareil ?')) { S.reinitialiser(); chargerListe(); } } }) : null));
}

function ligneSac(s) {
  const v0 = s.variantes[0] || { images: [] }, im = v0.images[0];
  const epuises = s.variantes.filter(v => v.epuise).length;
  const infos = [`${s.variantes.length} couleur${s.variantes.length > 1 ? 's' : ''}`];
  if (epuises) infos.push(`${epuises} épuisée${epuises > 1 ? 's' : ''}`);
  const i = sacs.indexOf(s);
  return el('li', { class: 'ligne-sac' + (s.visible === false ? ' masque' : '') + (stockRapide ? ' avec-stock' : '') },
    el('button', { class: 'ligne-principale', type: 'button', onclick: () => editer(s), 'aria-label': `Modifier ${s.nom}` },
      im ? el('img', { src: imgSrc(im.f, true), alt: '', width: 64, height: 64, loading: 'lazy' }) : el('span', { class: 'sans-photo', text: '?' }),
      el('span', { class: 'ligne-texte' }, el('strong', { text: s.nom }), el('span', { text: argent(s.prix) }), el('small', { text: infos.join(' · ') + (s.visible === false ? ' · Masqué du site' : '') }))),
    el('span', { class: 'ordre' },
      el('button', { class: 'btn-icone', type: 'button', text: '↑', 'aria-label': `Monter ${s.nom}`, disabled: i === 0, onclick: () => deplacer(i, -1) }),
      el('button', { class: 'btn-icone', type: 'button', text: '↓', 'aria-label': `Descendre ${s.nom}`, disabled: i === sacs.length - 1, onclick: () => deplacer(i, 1) })),
    stockRapide ? pucesStock(s) : null);
}

async function deplacer(i, sens) {
  const j = i + sens; if (j < 0 || j >= sacs.length) return;
  [sacs[i], sacs[j]] = [sacs[j], sacs[i]];
  const changes = [];
  sacs.forEach((s, k) => { const o = (k + 1) * 10; if (s.ordre !== o) { s.ordre = o; changes.push(s); } });
  afficherListe();
  try { for (const s of changes) await S.enregistrer(s); toast('Ordre enregistré.'); }
  catch (e) { toast(messageErreur(e)); chargerListe(); }
}

async function importer() {
  if (!await demander('Importer les 15 sacs de départ ?')) return;
  occupe('Import des sacs…');
  try {
    const j = await chargerCatalogueDuSite();
    const l = j.sacs.map((s, i) => ({ ...s, visible: s.visible !== false, ordre: s.ordre || (i + 1) * 10 }));
    await S.importer(l); toast(`${l.length} sacs importés.`);
  } catch (e) { toast(messageErreur(e)); }
  await chargerListe();
}

async function exporter() {
  let avis = []; try { avis = await S.listerAvis(); } catch { /* sans avis */ }
  const donnees = { version: 1, familles: FAMILLES, exporteLe: new Date().toISOString(), sacs: sacs.map(s => copie(s)), avis: avis.map(a => copie(a)) };
  const a = el('a', { href: URL.createObjectURL(new Blob([JSON.stringify(donnees, null, 1)], { type: 'application/json' })), download: 'produits.json' });
  document.body.append(a); a.click(); a.remove();
}

/* ---------- Éditeur d'un sac ---------- */
function nouvelleVariante() { return { nom: '', slug: '', couleur: '#c8b8a6', familles: [], epuise: false, description: '', inclus: '', details: [], images: [] }; }

function editer(original) {
  const nouveau = !original;
  const b = nouveau ? { id: '', nom: '', accroche: '', prix: 0, visible: true, ordre: (sacs.length + 1) * 10, ajouteLe: aujourdhui(), variantes: [nouvelleVariante()] } : copie(original);
  let ouverte = nouveau ? 0 : -1;
  modifie = false;
  const marquer = () => { modifie = true; };

  const champ = (label, input, aide) => el('div', { class: 'champ' }, el('label', { text: label, for: input.id }), input, aide ? el('p', { class: 'aide', text: aide }) : null);
  const nom = el('input', { id: 'f-nom', type: 'text', value: b.nom, maxlength: 80, required: true, autocapitalize: 'characters', oninput: e => { b.nom = e.target.value; marquer(); } });
  const accroche = el('input', { id: 'f-accroche', type: 'text', value: b.accroche || '', maxlength: 120, oninput: e => { b.accroche = e.target.value; marquer(); } });
  const prix = el('input', { id: 'f-prix', type: 'number', inputmode: 'numeric', min: 0, step: 500, value: b.prix, required: true, oninput: e => { b.prix = Math.max(0, Math.round(Number(e.target.value) || 0)); marquer(); } });
  const badge = el('select', { id: 'f-badge', onchange: e => { b.badge = e.target.value; marquer(); } },
    ...['', 'Nouveau', 'Populaire', 'Édition limitée'].map(v => el('option', { value: v, text: v || 'Aucun', selected: (b.badge || '') === v })));
  const contenance = el('textarea', { id: 'f-contenance', rows: 2, maxlength: 200, placeholder: 'Ex. : un téléphone, un portefeuille, des clés', oninput: e => { b.contenance = e.target.value; marquer(); } });
  contenance.value = b.contenance || '';
  const ajoute = el('input', { id: 'f-ajoute', type: 'date', value: b.ajouteLe || '', onchange: e => { b.ajouteLe = e.target.value; marquer(); } });
  const visible = el('input', { id: 'f-visible', type: 'checkbox', checked: b.visible !== false, onchange: e => { b.visible = e.target.checked; marquer(); } });
  const zoneVariantes = el('div', { class: 'variantes' });

  function dessinerVariantes() {
    zoneVariantes.replaceChildren(...b.variantes.map((v, i) => blocVariante(v, i)),
      el('button', { class: 'btn btn-secondaire', type: 'button', text: '+ Ajouter une couleur', onclick: () => { b.variantes.push(nouvelleVariante()); ouverte = b.variantes.length - 1; marquer(); dessinerVariantes(); } }));
  }

  function blocVariante(v, i) {
    const det = el('details', { class: 'variante', open: i === ouverte, ontoggle: e => { if (e.target.open) ouverte = i; } });
    const titre = el('span', { text: v.nom || 'Nouvelle couleur' });
    const etat = el('small', { text: v.epuise ? 'Épuisé' : '' });
    const pastille = el('span', { class: 'pastille' }); pastille.style.background = v.couleur;
    det.append(el('summary', {}, pastille, titre, etat, el('small', { class: 'nb-photos', text: `${v.images.length} photo${v.images.length > 1 ? 's' : ''}` })));
    const id = `v${i}-`;
    const inNom = el('input', { id: id + 'nom', type: 'text', value: v.nom, maxlength: 60, required: true, oninput: e => { v.nom = e.target.value; titre.textContent = v.nom || 'Nouvelle couleur'; marquer(); } });
    const inCouleur = el('input', { id: id + 'couleur', type: 'color', value: /^#[0-9a-f]{6}$/i.test(v.couleur) ? v.couleur : '#c8b8a6', oninput: e => { v.couleur = e.target.value; pastille.style.background = v.couleur; marquer(); } });
    const familles = el('fieldset', { class: 'familles' }, el('legend', { text: 'Famille de couleur (pour le filtre du site)' }),
      ...FAMILLES.map(f => el('label', { class: 'puce' }, el('input', { type: 'checkbox', checked: v.familles.includes(f), onchange: e => { v.familles = e.target.checked ? [...v.familles, f] : v.familles.filter(x => x !== f); marquer(); } }), ' ' + f)));
    const epuise = el('label', { class: 'interrupteur' }, el('input', { type: 'checkbox', checked: !!v.epuise, onchange: e => { v.epuise = e.target.checked; etat.textContent = v.epuise ? 'Épuisé' : ''; marquer(); } }), el('span', { text: 'Épuisé (le site affiche « Épuisé » et bloque l’ajout au panier)' }));
    const desc = el('textarea', { id: id + 'desc', rows: 4, maxlength: 1500, oninput: e => { v.description = e.target.value; marquer(); } }); desc.value = v.description || '';
    const inclus = el('input', { id: id + 'inclus', type: 'text', value: v.inclus || '', maxlength: 200, placeholder: 'ex. Bandoulière amovible', oninput: e => { v.inclus = e.target.value; marquer(); } });

    // Photos
    const grillePhotos = el('div', { class: 'photos' });
    const progression = el('p', { class: 'aide', 'aria-live': 'polite' });
    function dessinerPhotos() {
      grillePhotos.replaceChildren(...v.images.map((im, k) => el('figure', { class: 'photo' },
        el('img', { src: imgSrc(im.f, true), alt: im.alt || `Photo ${k + 1}`, width: 120, height: 120, loading: 'lazy' }),
        el('input', { type: 'text', value: im.alt || '', maxlength: 120, placeholder: 'Description (ex. vue de face)', 'aria-label': `Description de la photo ${k + 1}`, oninput: e => { im.alt = e.target.value; marquer(); } }),
        el('div', { class: 'photo-actions' },
          el('button', { type: 'button', class: 'btn-icone', text: '←', 'aria-label': 'Avancer la photo', disabled: k === 0, onclick: () => { [v.images[k - 1], v.images[k]] = [v.images[k], v.images[k - 1]]; marquer(); dessinerPhotos(); } }),
          el('button', { type: 'button', class: 'btn-icone', text: '→', 'aria-label': 'Reculer la photo', disabled: k === v.images.length - 1, onclick: () => { [v.images[k + 1], v.images[k]] = [v.images[k], v.images[k + 1]]; marquer(); dessinerPhotos(); } }),
          el('button', { type: 'button', class: 'btn-icone danger', text: '✕', 'aria-label': 'Retirer la photo', onclick: async () => { if (await demander('Retirer cette photo du sac ?')) { v.images.splice(k, 1); marquer(); dessinerPhotos(); } } })),
        k === 0 ? el('figcaption', { text: 'Photo principale' }) : null)));
    }
    dessinerPhotos();
    const fichier = el('input', { type: 'file', accept: 'image/*', multiple: true, class: 'visuellement-cache', id: id + 'fichier', onchange: async e => {
      const liste = [...e.target.files]; e.target.value = '';
      for (let k = 0; k < liste.length; k++) {
        progression.textContent = `Envoi de la photo ${k + 1} sur ${liste.length}…`;
        try { const im = await S.envoyerPhoto(liste[k]); im.alt = ''; v.images.push(im); marquer(); dessinerPhotos(); }
        catch (er) { toast(messageErreur(er)); }
      }
      progression.textContent = '';
    } });

    // Détails (dimensions, etc.)
    const zoneDetails = el('div', { class: 'details-zone' });
    function dessinerDetails() {
      zoneDetails.replaceChildren(...(v.details || []).map((d, k) => {
        const lignes = el('textarea', { rows: 3, 'aria-label': `Lignes de la rubrique ${k + 1}`, placeholder: 'Une information par ligne', oninput: e => { d.lignes = e.target.value.split('\n').map(x => x.trim()).filter(Boolean); marquer(); } });
        lignes.value = (d.lignes || []).join('\n');
        return el('div', { class: 'detail' },
          el('input', { type: 'text', value: d.titre || '', maxlength: 60, placeholder: 'Titre (ex. Dimensions)', 'aria-label': `Titre de la rubrique ${k + 1}`, oninput: e => { d.titre = e.target.value; marquer(); } }),
          lignes,
          el('button', { type: 'button', class: 'btn-lien danger', text: 'Retirer cette rubrique', onclick: () => { v.details.splice(k, 1); marquer(); dessinerDetails(); } }));
      }), el('button', { type: 'button', class: 'btn-lien', text: '+ Ajouter une rubrique (ex. Dimensions)', onclick: () => { v.details = v.details || []; v.details.push({ titre: '', lignes: [] }); marquer(); dessinerDetails(); } }));
    }
    dessinerDetails();

    det.append(
      champ('Nom de la couleur', inNom),
      el('div', { class: 'champ ligne' }, el('label', { for: inCouleur.id, text: 'Teinte de la pastille' }), inCouleur),
      familles, epuise,
      el('h3', { text: 'Photos' }), grillePhotos, progression,
      el('label', { for: fichier.id, class: 'btn btn-secondaire', text: '+ Ajouter des photos' }), fichier,
      champ('Description', desc),
      champ('Inclus avec le sac (facultatif)', inclus),
      el('h3', { text: 'Détails' }), zoneDetails,
      el('div', { class: 'actions-variante' },
        el('button', { type: 'button', class: 'btn-lien', text: 'Monter', disabled: i === 0, onclick: () => { [b.variantes[i - 1], b.variantes[i]] = [b.variantes[i], b.variantes[i - 1]]; ouverte = i - 1; marquer(); dessinerVariantes(); } }),
        el('button', { type: 'button', class: 'btn-lien', text: 'Descendre', disabled: i === b.variantes.length - 1, onclick: () => { [b.variantes[i + 1], b.variantes[i]] = [b.variantes[i], b.variantes[i + 1]]; ouverte = i + 1; marquer(); dessinerVariantes(); } }),
        el('button', { type: 'button', class: 'btn-lien danger', text: 'Supprimer cette couleur', disabled: b.variantes.length === 1, onclick: async () => { if (await demander(`Supprimer la couleur « ${v.nom || 'sans nom'} » ?`)) { b.variantes.splice(i, 1); ouverte = -1; marquer(); dessinerVariantes(); } } })));
    return det;
  }
  dessinerVariantes();

  async function enregistrer(e) {
    e.preventDefault();
    b.nom = b.nom.trim().toUpperCase();
    const pb = [];
    if (!b.nom) pb.push('Donnez un nom au modèle.');
    if (!(b.prix > 0)) pb.push('Indiquez un prix.');
    const slugs = new Set();
    b.variantes.forEach((v, i) => {
      v.nom = (v.nom || '').trim();
      if (!v.nom) { pb.push(`La couleur n° ${i + 1} n’a pas de nom.`); return; }
      let sl = slug(v.nom) || `couleur-${i + 1}`, n = 2; while (slugs.has(sl)) sl = `${slug(v.nom)}-${n++}`; slugs.add(sl); v.slug = sl;
      if (!v.images.length) pb.push(`La couleur « ${v.nom} » n’a pas de photo.`);
    });
    if (pb.length) { await informer(pb.join('\n')); return; }
    b.contenance = (b.contenance || '').trim(); if (!b.contenance) delete b.contenance;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(b.ajouteLe || '')) delete b.ajouteLe;
    if (nouveau) { let id = slug(b.nom) || 'sac', n = 2; const base = id; while (sacs.some(s => s.id === id)) id = `${base}-${n++}`; b.id = id; }
    occupe('Enregistrement…');
    try {
      await S.enregistrer(b); modifie = false; occupe(); toast(S.demo ? 'Enregistré sur cet appareil (démo).' : 'Enregistré. Le site est à jour.');
      await chargerListe();
    } catch (er) { occupe(); toast(messageErreur(er)); }
  }

  vue(el('form', { class: 'editeur', novalidate: true, onsubmit: enregistrer },
    el('div', { class: 'tete-liste' },
      el('button', { type: 'button', class: 'btn-lien', text: '‹ Mes sacs', onclick: async () => { if (!modifie || await demander('Quitter sans enregistrer ?')) { modifie = false; afficherListe(); } } }),
      el('h1', { text: nouveau ? 'Nouveau sac' : b.nom })),
    !nouveau ? el('p', { class: 'aide' }, 'Page du sac : ', el('a', { href: `${R}sac.html?modele=${encodeURIComponent(b.id)}`, text: `sac.html?modele=${b.id}` })) : null,
    !nouveau ? el('button', { type: 'button', class: 'btn btn-secondaire btn-image', text: 'Créer une image pour statut', onclick: async () => { if (!modifie || await demander('Quitter sans enregistrer ?')) { marquer(false); imageStatut(original); } } }) : null,
    el('section', { class: 'bloc' },
      champ('Nom du modèle', nom, 'Écrit en majuscules sur le site, comme aujourd’hui.'),
      champ('Accroche (petite phrase au-dessus du nom)', accroche),
      champ('Prix (F CFA)', prix),
      champ('Étiquette sur la photo', badge, 'Affichée en haut de la carte du sac. « Nouveau » met aussi le sac dans « Nouveautés » sur l’accueil.'),
      champ('Ajouté le', ajoute, 'Dans « Nouveautés », les sacs vont du plus récent au plus ancien.'),
      champ('Ce qu’il peut contenir', contenance, 'Affiché sur la page du sac. Laissez vide si vous n’avez pas vérifié : la ligne ne s’affiche pas.'),
      el('label', { class: 'interrupteur' }, visible, el('span', { text: 'Visible sur le site' }))),
    el('section', { class: 'bloc' }, el('h2', { text: 'Couleurs' }), zoneVariantes),
    !nouveau ? el('section', { class: 'bloc zone-danger' },
      el('button', { type: 'button', class: 'btn btn-danger', text: 'Supprimer ce sac', onclick: async () => {
        if (!await demander(`Supprimer définitivement « ${b.nom} » du site ?`)) return;
        occupe('Suppression…');
        try { await S.supprimer(b.id); modifie = false; occupe(); toast('Sac supprimé.'); await chargerListe(); } catch (er) { occupe(); toast(messageErreur(er)); }
      } }),
      el('p', { class: 'aide', text: 'Astuce : décochez plutôt « Visible sur le site » pour le cacher sans le perdre.' })) : null,
    el('div', { class: 'barre-enregistrer' },
      el('button', { type: 'submit', class: 'btn', text: 'Enregistrer' }))));
}

/* ---------- Commandes ---------- */
const NOMS_STATUTS = { nouvelle: 'À confirmer', confirmee: 'Confirmée', livree: 'Livrée', annulee: 'Annulée' };
const dateCourte = d => new Date(d).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Abidjan' });
function lienWa(tel, texte) { let n = (tel || '').replace(/\D/g, '').replace(/^00/, ''); if (n.length === 10 && n[0] === '0') n = '225' + n; return `https://wa.me/${n}?text=${encodeURIComponent(texte)}`; }
let filtreCommandes = '';
async function afficherCommandes(ouverte, filtre) {
  if (typeof filtre === 'string') filtreCommandes = filtre;
  occupe('Chargement des commandes…');
  let liste = [], erreur = '';
  try { liste = await S.listerCommandes(); } catch (e) { erreur = messageErreur(e); }
  occupe(); marquer(false); onglet('commandes');
  const zone = el('div'), puces = el('div', { class: 'filtres-commandes', role: 'group', 'aria-label': 'Filtrer les commandes' });
  const dessiner = () => {
    puces.replaceChildren(...[['', 'Toutes'], ...Object.entries(NOMS_STATUTS)].map(([k, nom]) => {
      const nb = liste.filter(c => !k || c.statut === k).length;
      return el('button', { type: 'button', class: 'puce', 'aria-pressed': String(filtreCommandes === k), text: `${nom} (${nb})`, onclick: () => { filtreCommandes = k; dessiner(); } });
    }));
    const l = liste.filter(c => !filtreCommandes || c.statut === filtreCommandes);
    zone.replaceChildren(...l.map(c => blocCommande(c, c.id === ouverte)));
    if (!l.length) zone.append(el('p', { class: 'vide', text: liste.length ? 'Aucune commande dans cette liste.' : 'Aucune commande pour l’instant.' }));
  };
  dessiner();
  vue(el('div', { class: 'tete-liste' }, el('h1', { text: 'Commandes' }), el('button', { class: 'btn', type: 'button', text: '+ Noter une commande', onclick: () => noterCommande() })),
    S.demo ? el('p', { class: 'note-demo', text: 'Commandes d’exemple, pour essayer. Aucun e-mail ne part en mode démo.' }) : null,
    erreur ? el('p', { class: 'erreur', role: 'alert', text: erreur }) : null,
    !S.demo && !COMMANDES_ACTIVES ? el('p', { class: 'aide', text: 'Les commandes du site arrivent sur WhatsApp. Notez-les ici pour les suivre : un copier-coller du message suffit.' }) : null,
    puces, zone, el('button', { class: 'btn-lien', type: 'button', text: 'Actualiser la liste', onclick: () => afficherCommandes() }));
}
function blocCommande(c, ouverte) {
  const agir = async (question, action, fait) => {
    if (question && !await demander(question)) return;
    occupe('Un instant…');
    try { const r = await action(); occupe(); toast(typeof fait === 'function' ? fait(r || {}) : fait); await afficherCommandes(c.id); }
    catch (e) { occupe(); toast(messageErreur(e)); }
  };
  const statut = (s, texte, cls, question, fait) => el('button', { type: 'button', class: 'btn ' + cls, text: texte, onclick: () => agir(question, () => S.statutCommande(c, s), fait) });
  const m = c.emails || {}, suivi = [], ps = c.paiement_statut || 'aucun', paye = ps === 'paye';
  const nomPaiement = { attente: 'Wave, pas encore payé', paye: 'Payé par Wave' + (c.wave_transaction ? ` (${c.wave_transaction})` : ''), a_verifier: 'Wave, montant à vérifier dans Wave Business' }[ps] || (c.paiement === 'wave' ? 'Wave, à vérifier' : 'À la livraison');
  if (m.boutique === false) suivi.push('L’e-mail à la boutique n’est pas parti.');
  if (c.email && m.recue === false) suivi.push('L’e-mail « commande reçue » n’est pas parti à la cliente.');
  if (c.email && m.confirmee === true) suivi.push('E-mail de confirmation envoyé à la cliente.');
  if (c.email && m.confirmee === false) suivi.push('L’e-mail de confirmation n’est pas parti.');
  const ligne = (a, b) => el('tr', {}, el('td', { text: a }), el('td', { text: b }));
  const actions = [];
  if (c.statut === 'nouvelle') actions.push(statut('confirmee', 'Confirmer la commande', ps === 'attente' ? 'btn-secondaire' : '', ps === 'attente' ? 'Cette commande n’est pas encore payée. La confirmer quand même ?' : c.email ? 'Confirmer cette commande ? La cliente recevra un e-mail de confirmation.' : 'Confirmer cette commande ? La cliente n’a pas donné d’e-mail : prévenez-la sur WhatsApp.',
    r => 'Commande confirmée.' + (r.email === false ? ' L’e-mail n’est pas parti : prévenez la cliente sur WhatsApp.' : '')));
  if (c.statut === 'confirmee') actions.push(statut('livree', 'Marquer comme livrée', '', '', 'Commande livrée.'));
  if (ps === 'attente' && S.verifierPaiement) actions.unshift(el('button', { type: 'button', class: 'btn', text: 'Vérifier le paiement', onclick: () => agir('', () => S.verifierPaiement(c), r => r.paye ? 'Paiement reçu.' : 'Wave n’a pas reçu de paiement.') }));
  actions.push(el('a', { class: 'btn btn-secondaire', href: lienWa(c.telephone, `Bonjour, c’est la boutique NUB DI, au sujet de votre commande n° ${c.numero}.`), target: '_blank', rel: 'noopener', text: 'Écrire sur WhatsApp' }));
  if (c.statut === 'confirmee' && c.email && m.confirmee === false && S.renvoyerConfirmation) actions.push(el('button', { type: 'button', class: 'btn btn-secondaire', text: 'Renvoyer l’e-mail', onclick: () => agir('', () => S.renvoyerConfirmation(c), r => r.email ? 'E-mail envoyé.' : 'L’e-mail n’est pas parti.') }));
  if (c.statut === 'nouvelle' || c.statut === 'confirmee') actions.push(statut('annulee', 'Annuler', 'btn-secondaire', paye ? 'Annuler cette commande déjà payée ? Le remboursement n’est pas automatique : faites-le dans Wave Business, puis prévenez la cliente.' : 'Annuler cette commande ? Aucun e-mail ne part : prévenez la cliente sur WhatsApp.', 'Commande annulée.'));
  if (c.statut === 'annulee') actions.push(statut('nouvelle', 'Remettre à confirmer', 'btn-secondaire', '', 'Commande remise à confirmer.'));
  if (c.statut === 'livree' || c.statut === 'annulee') actions.push(el('button', { type: 'button', class: 'btn btn-danger', text: 'Supprimer', onclick: () => agir(`Supprimer définitivement la commande n° ${c.numero} et les coordonnées de la cliente ?`, () => S.supprimerCommande(c.id), 'Commande supprimée.') }));
  return el('details', { class: 'commande', open: ouverte === true },
    el('summary', {}, el('strong', { text: `N° ${c.numero}, ${c.nom}` }), el('span', { class: 'statut statut-' + c.statut, text: c.statut === 'nouvelle' && ps === 'attente' ? 'Paiement en attente' : c.statut === 'nouvelle' && paye ? 'Payée, à confirmer' : NOMS_STATUTS[c.statut] }),
      el('small', { text: `${dateCourte(c.cree_le)}, ${c.commune || 'en boutique'}` }), el('span', { text: argent(c.total) })),
    el('table', {}, el('tbody', {}, c.lignes.map(x => ligne(`${x.nom}, ${x.couleur} × ${x.qte}`, argent(x.prix * x.qte))), ligne('Livraison', argent(c.livraison)), ligne('Total', argent(c.total)))),
    el('dl', {}, [['Téléphone', c.telephone || 'Non donné'], ['E-mail', c.email || 'Non donné'], ['Adresse', [c.commune, c.adresse].filter(Boolean).join(', ') || 'Vente en boutique'], ...(c.cadeau ? [['Cadeau', c.cadeau]] : []), ...(c.note ? [['Note', c.note]] : []), ['Paiement', nomPaiement]].flatMap(([a, b]) => [el('dt', { text: a }), el('dd', { text: b })])),
    suivi.map(t => el('p', { class: 'aide', text: t })),
    c.telephone && c.statut !== 'annulee' ? el('div', { class: 'messages-prets' }, el('p', { class: 'aide', text: 'Messages WhatsApp prêts, à relire avant d’envoyer :' }),
      messagesPrets(c, argent).map(([titre, texte]) => el('a', { class: 'puce', href: lienWa(c.telephone, texte), target: '_blank', rel: 'noopener', text: titre }))) : null,
    el('div', { class: 'commande-actions' }, actions));
}

/* ---------- Avis clientes ---------- */
let avisListe = [];
async function afficherAvis() {
  occupe('Chargement des avis…');
  try { avisListe = await S.listerAvis(); } catch (e) { toast(messageErreur(e)); avisListe = []; }
  occupe(); modifie = false; onglet('avis');
  const ul = el('ul', { class: 'liste-sacs' });
  ul.replaceChildren(...avisListe.map(a => el('li', { class: 'ligne-sac' + (a.visible === false ? ' masque' : '') },
    el('button', { class: 'ligne-principale', type: 'button', onclick: () => editerAvis(a), 'aria-label': `Modifier l’avis de ${a.prenom}` },
      a.photo ? el('img', { src: imgSrc(a.photo.f, true), alt: '', width: 64, height: 64, loading: 'lazy' }) : el('span', { class: 'sans-photo', text: '“' }),
      el('span', { class: 'ligne-texte' }, el('strong', { text: a.prenom + (a.commune ? ', ' + a.commune : '') }),
        el('span', { text: a.texte.length > 70 ? a.texte.slice(0, 70) + '…' : a.texte }),
        el('small', { text: (a.date || '') + (a.visible === false ? ' · Masqué du site' : '') }))))));
  if (!avisListe.length) ul.append(el('li', { class: 'vide', text: 'Aucun avis pour l’instant. La section « Elles portent NUB DI » reste cachée sur le site tant qu’il n’y a pas d’avis visible.' }));
  vue(el('div', { class: 'tete-liste' },
      el('h1', { text: `Avis clientes (${avisListe.length})` }),
      el('button', { class: 'btn', type: 'button', text: '+ Ajouter un avis', onclick: () => editerAvis(null) })),
    S.demo ? el('p', { class: 'note-demo', text: 'Les changements restent dans ce navigateur. Ouvrez le site dans ce même navigateur pour les voir.' }) : null,
    el('p', { class: 'aide', text: 'Publiez seulement de vrais avis, avec l’accord de la cliente pour son texte, son prénom et sa photo.' }),
    ul);
}

function editerAvis(original) {
  const nouveau = !original;
  const a = nouveau ? { prenom: '', commune: '', texte: '', sac: '', photo: null, accord: false, visible: true, date: aujourdhui() } : copie(original);
  modifie = false; const marquer = () => { modifie = true; };
  const champ = (label, input, aide) => el('div', { class: 'champ' }, el('label', { text: label, for: input.id }), input, aide ? el('p', { class: 'aide', text: aide }) : null);
  const prenom = el('input', { id: 'a-prenom', type: 'text', maxlength: 40, required: true, value: a.prenom, autocomplete: 'off', oninput: e => { a.prenom = e.target.value; marquer(); } });
  const commune = el('input', { id: 'a-commune', type: 'text', maxlength: 40, value: a.commune || '', oninput: e => { a.commune = e.target.value; marquer(); } });
  const texte = el('textarea', { id: 'a-texte', rows: 4, maxlength: 400, required: true, oninput: e => { a.texte = e.target.value; marquer(); } }); texte.value = a.texte;
  const sac = el('select', { id: 'a-sac', onchange: e => { a.sac = e.target.value; marquer(); } },
    el('option', { value: '', text: 'Aucun en particulier' }), ...sacs.map(s => el('option', { value: s.id, text: s.nom, selected: a.sac === s.id })));
  const date = el('input', { id: 'a-date', type: 'date', value: a.date || '', onchange: e => { a.date = e.target.value; marquer(); } });
  const accord = el('input', { id: 'a-accord', type: 'checkbox', checked: a.accord === true, onchange: e => { a.accord = e.target.checked; marquer(); } });
  const visible = el('input', { id: 'a-visible', type: 'checkbox', checked: a.visible !== false, onchange: e => { a.visible = e.target.checked; marquer(); } });
  const zonePhoto = el('div', { class: 'photos' });
  const fichier = el('input', { type: 'file', accept: 'image/*', class: 'visuellement-cache', id: 'a-fichier', onchange: async e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    occupe('Envoi de la photo…');
    try { const r = await S.envoyerPhoto(f); a.photo = { f: r.f, w: r.w, h: r.h }; marquer(); dessinerPhoto(); } catch (er) { toast(messageErreur(er)); }
    occupe();
  } });
  function dessinerPhoto() {
    zonePhoto.replaceChildren(a.photo
      ? el('figure', { class: 'photo' }, el('img', { src: imgSrc(a.photo.f, true), alt: '', width: 96, height: 96 }),
          el('button', { type: 'button', class: 'btn-icone danger', text: '✕', 'aria-label': 'Retirer la photo', onclick: () => { a.photo = null; marquer(); dessinerPhoto(); } }))
      : el('label', { class: 'btn btn-secondaire', for: 'a-fichier', text: '+ Ajouter la photo de la cliente' }));
  }
  dessinerPhoto();
  async function enregistrer(e) {
    e.preventDefault();
    a.prenom = a.prenom.trim(); a.texte = a.texte.trim(); a.commune = (a.commune || '').trim();
    const pb = [];
    if (!a.prenom) pb.push('Écrivez le prénom de la cliente.');
    if (!a.texte) pb.push('Écrivez son avis.');
    if (!a.accord) pb.push('Cochez la case d’accord : on ne publie un avis qu’avec l’accord de la cliente.');
    if (pb.length) { await informer(pb.join('\n')); return; }
    if (!a.commune) delete a.commune; if (!a.sac) delete a.sac; if (!a.photo) delete a.photo;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(a.date || '')) a.date = aujourdhui();
    occupe('Enregistrement…');
    try { await S.enregistrerAvis(a); modifie = false; occupe(); toast(S.demo ? 'Avis enregistré dans ce navigateur (démo).' : 'Avis enregistré. Le site est à jour.'); await afficherAvis(); }
    catch (er) { occupe(); toast(messageErreur(er)); }
  }
  vue(el('form', { class: 'editeur', novalidate: true, onsubmit: enregistrer },
    el('div', { class: 'tete-liste' },
      el('button', { type: 'button', class: 'btn-lien', text: '‹ Avis clientes', onclick: async () => { if (!modifie || await demander('Quitter sans enregistrer ?')) { modifie = false; afficherAvis(); } } }),
      el('h1', { text: nouveau ? 'Nouvel avis' : 'Avis de ' + a.prenom })),
    el('section', { class: 'bloc' },
      champ('Prénom de la cliente', prenom, 'Le prénom seulement, comme elle l’accepte.'),
      champ('Commune (facultatif)', commune),
      champ('Son avis', texte, 'Ses mots, sans les changer. 400 caractères au plus.'),
      champ('Sac concerné (facultatif)', sac),
      champ('Date de l’avis', date)),
    el('section', { class: 'bloc' }, el('h2', { text: 'Photo (facultatif)' }),
      el('p', { class: 'aide', text: 'Une photo de la cliente avec son sac, si elle accepte qu’elle soit sur le site.' }), zonePhoto, fichier),
    el('section', { class: 'bloc' },
      el('label', { class: 'interrupteur' }, accord, el('span', { text: 'La cliente a accepté que son avis, son prénom et sa photo soient publiés sur le site' })),
      el('label', { class: 'interrupteur' }, visible, el('span', { text: 'Visible sur le site' }))),
    !nouveau ? el('section', { class: 'bloc zone-danger' },
      el('button', { type: 'button', class: 'btn btn-danger', text: 'Supprimer cet avis', onclick: async () => {
        if (!await demander(`Supprimer l’avis de ${a.prenom} ?`)) return;
        occupe('Suppression…');
        try { await S.supprimerAvis(a.id); modifie = false; occupe(); toast('Avis supprimé.'); await afficherAvis(); } catch (er) { occupe(); toast(messageErreur(er)); }
      } })) : null,
    el('div', { class: 'barre-enregistrer' }, el('button', { type: 'submit', class: 'btn', text: 'Enregistrer l’avis' }))));
}

export { $, el, argent, copie, imgSrc, toast, occupe, messageErreur, demander, informer, vue, onglet, marquer, S, sacs, R, CFG, afficherCommandes, chargerListe, afficherListe, actualiserSacs, ecranNouveauMotDePasse };
demarrer();
