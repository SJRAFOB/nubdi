/* NUB DI : commandes et e-mails automatiques (Supabase Edge Function « commandes », README étape 7).
   - Le site envoie une commande : elle est vérifiée, enregistrée, puis un e-mail part à la boutique et un à la cliente
     (si elle a donné son adresse).
   - Paiement Wave (facultatif) : la fonction crée le paiement, puis Wave la prévient par un message signé. Les e-mails partent
     seulement une fois le paiement reçu.
   - L'admin change le statut d'une commande : à « confirmée », la cliente reçoit l'e-mail de confirmation.
   Règles de sécurité :
   - les prix viennent toujours de la base, jamais du navigateur ;
   - personne ne lit les commandes par ici : la lecture passe par la RLS, réservée à l'admin ;
   - changer un statut demande la session d'un compte présent dans public.admins ;
   - l'e-mail à la cliente ne reprend aucun texte libre, pour que personne ne s'en serve pour envoyer du spam.
   Secrets à créer dans Supabase (jamais dans le site) : RESEND_API_KEY, EMAIL_BOUTIQUE, EMAIL_EXPEDITEUR.
   Pour Wave : WAVE_API_KEY, WAVE_SIGNING_SECRET (signature de nos demandes), WAVE_WEBHOOK_SECRET (signature des messages de Wave).
   « Verify JWT » doit être désactivé : la fonction vérifie elle-même ses droits. */

// Mêmes communes et mêmes prix que assets/js/config.js : _outils/tests/commandes.test.mjs vérifie qu'ils sont identiques.
export const ZONES: Record<string, [string, number]> = {
  'adjame': ['Adjamé', 1500],
  'plateau': ['Plateau', 1500],
  'attecoube': ['Attécoubé', 1500],
  'abobo': ['Abobo', 1500],
  'yopougon': ['Yopougon', 1500],
  'cocody': ['Cocody', 1500],
  'treichville': ['Treichville', 1500],
  'marcory': ['Marcory', 1500],
  'koumassi': ['Koumassi', 2000],
  'port-bouet': ['Port-Bouët', 2000],
  'bingerville': ['Bingerville', 2000],
  'anyama': ['Anyama', 2000],
  'songon': ['Songon', 2000],
  'alentours': ['Grand-Bassam', 3000]
};
const SITES = ['https://nub-di.com', 'https://www.nub-di.com', 'https://sjrafob.github.io'];
// Adresse de retour après le paiement : la racine du site, sauf sur GitHub Pages
const RACINES: Record<string, string> = { 'https://sjrafob.github.io': '/nubdi/' };
const STATUTS = ['nouvelle', 'confirmee', 'livree', 'annulee'];
const MAX_PAR_IP_HEURE = 5, MAX_PAR_JOUR = 60, MAX_PAR_EMAIL_JOUR = 3, MOIS_CONSERVATION = 12;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const EMAIL = /^[^\s@<>"',;:()\\[\]]{1,64}@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,24}$/i;

type Env = (cle: string) => string | undefined;
class Refus extends Error { statut: number; constructor(statut: number, message: string) { super(message); this.statut = statut; } }

/* ---------- Petits outils ---------- */
const echapper = (t: unknown) => String(t ?? '').replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
const ligneSimple = (t: unknown, max: number) => String(t ?? '').replace(/[\u0000-\u001f\u007f\u2028\u2029]+/g, ' ').trim().slice(0, max);
const argent = (n: number, en = false) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, en ? ',' : ' ') + ' F CFA';
const ilYa = (heures: number) => new Date(Date.now() - heures * 3600000).toISOString();
async function empreinte(t: string) {
  const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t));
  return Array.from(new Uint8Array(h)).map((x) => x.toString(16).padStart(2, '0')).join('').slice(0, 32);
}
export function numeroWhatsapp(tel: string) {
  const n = tel.replace(/\D/g, '').replace(/^00/, '');
  return n.length === 10 && n[0] === '0' ? '225' + n : n;
}

/* ---------- Base de données (API REST de Supabase, avec la clé secrète qui reste sur le serveur) ---------- */
function base(env: Env) {
  const url = (env('SUPABASE_URL') || '').replace(/\/+$/, '');
  let cle = '';
  try { cle = JSON.parse(env('SUPABASE_SECRET_KEYS') || '{}').default || ''; } catch { /* ancienne clé ci-dessous */ }
  cle = cle || env('SUPABASE_SERVICE_ROLE_KEY') || '';
  if (!url || !cle) throw new Error('Clés Supabase absentes');
  // Une nouvelle clé (sb_secret_…) va seulement dans « apikey » ; l'ancienne (eyJ…) aussi dans « Authorization »
  const entetes: Record<string, string> = { apikey: cle, 'Content-Type': 'application/json' };
  if (cle.startsWith('eyJ')) entetes.Authorization = 'Bearer ' + cle;
  async function appel(methode: string, chemin: string, corps?: unknown, prefer = 'return=representation') {
    const r = await fetch(url + '/rest/v1/' + chemin, { method: methode, headers: { ...entetes, Prefer: prefer }, body: corps === undefined ? undefined : JSON.stringify(corps) });
    if (!r.ok) { const e = new Error('Base : ' + r.status + ' ' + (await r.text()).slice(0, 200)) as Error & { code?: number }; e.code = r.status; throw e; }
    const t = await r.text(); return t ? JSON.parse(t) : [];
  }
  async function compter(filtre: string) {
    const r = await fetch(url + '/rest/v1/commandes?select=id&limit=1&' + filtre, { headers: { ...entetes, Prefer: 'count=exact' } });
    if (!r.ok) throw new Error('Base : ' + r.status);
    await r.body?.cancel(); return Number((r.headers.get('content-range') || '').split('/')[1]) || 0;
  }
  async function utilisateur(jeton: string) {
    const r = await fetch(url + '/auth/v1/user', { headers: { apikey: cle, Authorization: 'Bearer ' + jeton } });
    return r.ok ? await r.json() : null;
  }
  return { appel, compter, utilisateur, cle };
}

/* ---------- E-mails ---------- */
type Ligne = { nom: string; couleur: string; qte: number; prix: number };
type Commande = { id: string; numero: number; nom: string; telephone: string; email: string | null; commune: string; adresse: string; lignes: Ligne[];
  sous_total: number; livraison: number; total: number; paiement: string; langue: string; statut: string; emails: Record<string, boolean>;
  cadeau?: string | null; paiement_statut?: string; wave_session?: string | null; wave_transaction?: string | null };
type Message = { sujet: string; html: string; texte: string };

function gabarit(titre: string, corps: string, pied: string, langue: string) {
  return `<!DOCTYPE html><html lang="${langue}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${echapper(titre)}</title></head>
<body style="margin:0;background:#f8f5f0;color:#28231f;font:16px/1.55 Arial,sans-serif"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:20px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff">
<tr><td align="center" style="background:#28231f;border-bottom:3px solid #b8955a;padding:22px;color:#f8f5f0;font:24px Georgia,serif;letter-spacing:6px">NUB DI</td></tr>
<tr><td style="padding:26px 22px"><h1 style="margin:0 0 14px;font:24px/1.3 Georgia,serif">${echapper(titre)}</h1>${corps}</td></tr>
<tr><td style="padding:18px 22px;border-top:1px solid #efe8df;color:#62564d;font-size:13px">${pied}</td></tr></table></td></tr></table></body></html>`;
}
function tableau(c: Commande, en: boolean) {
  const l = (a: string, b: string, gras = false) => `<tr><td style="padding:8px 0;border-bottom:1px solid #efe8df${gras ? ';font-weight:bold' : ''}">${echapper(a)}</td><td align="right" style="padding:8px 0 8px 12px;border-bottom:1px solid #efe8df;white-space:nowrap${gras ? ';font-weight:bold' : ''}">${echapper(b)}</td></tr>`;
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:16px 0">${lignesRecap(c, en).map(([a, b], i, t) => l(a, b, i === t.length - 1)).join('')}</table>`;
}
function lignesRecap(c: Commande, en: boolean): [string, string][] {
  return [...c.lignes.map((x): [string, string] => [`${x.nom}, ${x.couleur} × ${x.qte}`, argent(x.prix * x.qte, en)]),
    [`${en ? 'Delivery' : 'Livraison'} (${c.commune})`, argent(c.livraison, en)], ['Total', argent(c.total, en)]];
}
const paragraphe = (t: string) => `<p style="margin:0 0 12px">${echapper(t)}</p>`;
const enTexte = (c: Commande, en: boolean) => lignesRecap(c, en).map((x) => x.join(' : ')).join('\n');

export function emailBoutique(c: Commande, totalAffiche: number | null): Message {
  const infos: [string, string][] = [['Cliente', c.nom], ['Téléphone', c.telephone], ['E-mail', c.email || 'non donné'], ['Commune', c.commune], ['Quartier et repère', c.adresse], ...(c.cadeau ? [['Cadeau', c.cadeau] as [string, string]] : []),
    ['Paiement', c.paiement_statut === 'paye' ? `Payé par Wave (transaction ${c.wave_transaction || 'à retrouver dans Wave'})` : c.paiement === 'wave' ? 'Wave (à vérifier)' : 'À la livraison']];
  const alerte = totalAffiche !== null && totalAffiche !== c.total ? `Attention : la cliente a vu un total de ${argent(totalAffiche)} sur le site. Vérifiez le prix avec elle.` : '';
  const sujet = `Commande n° ${c.numero} : ${c.nom}, ${argent(c.total)}`;
  const html = gabarit(`Nouvelle commande n° ${c.numero}`,
    (alerte ? `<p style="margin:0 0 12px;padding:10px;background:#fff4d6">${echapper(alerte)}</p>` : '') + infos.map(([a, b]) => `<p style="margin:0 0 6px"><strong>${a} :</strong> ${echapper(b)}</p>`).join('') + tableau(c, false) +
    `<p style="margin:18px 0 0"><a href="https://wa.me/${numeroWhatsapp(c.telephone)}" style="display:inline-block;background:#28231f;color:#ffffff;padding:13px 20px;text-decoration:none">Écrire à la cliente sur WhatsApp</a></p>`,
    'Vérifiez la disponibilité, puis ouvrez l’administration et touchez « Confirmer la commande ».' + (c.email ? ' La cliente recevra alors un e-mail de confirmation.' : ' La cliente n’a pas donné d’e-mail : confirmez-lui sur WhatsApp.'), 'fr');
  return { sujet: ligneSimple(sujet, 150), html, texte: [sujet, alerte, ...infos.map((x) => x.join(' : ')), '', enTexte(c, false)].filter((x, i) => x || i > 1).join('\n') };
}
export function emailCliente(c: Commande, confirmee: boolean): Message {
  const en = c.langue === 'en', n = c.numero;
  const t = en ? {
    titre: confirmee ? `Your order no. ${n} is confirmed` : `We have received your order no. ${n}`,
    intro: confirmee ? 'Good news: the shop has checked your order and confirms it.' : 'Thank you for your order. The shop will now check that your bags are available.',
    suite: confirmee ? 'The shop will contact you by phone or WhatsApp to arrange delivery.' : 'You will receive another email once the shop has confirmed your order.',
    paiement: c.paiement_statut === 'paye' ? 'We have received your Wave payment. Nothing to pay on delivery.' : c.paiement === 'wave' ? 'Payment: Wave.' : 'You pay on delivery, after inspecting your bag.',
    pied: 'A question? Message us on WhatsApp: +225 07 19 93 06 61. If you did not place this order, you can ignore this email.'
  } : {
    titre: confirmee ? `Votre commande n° ${n} est confirmée` : `Nous avons bien reçu votre commande n° ${n}`,
    intro: confirmee ? 'Bonne nouvelle : la boutique a vérifié votre commande et la confirme.' : 'Merci pour votre commande. La boutique vérifie maintenant que vos sacs sont disponibles.',
    suite: confirmee ? 'La boutique vous contacte par téléphone ou WhatsApp pour organiser la livraison.' : 'Vous recevrez un autre e-mail dès que la boutique aura confirmé votre commande.',
    paiement: c.paiement_statut === 'paye' ? 'Nous avons reçu votre paiement Wave. Vous n’avez rien à payer à la livraison.' : c.paiement === 'wave' ? 'Paiement : Wave.' : 'Vous payez à la livraison, après avoir inspecté votre sac.',
    pied: 'Une question ? Écrivez-nous sur WhatsApp : +225 07 19 93 06 61. Si vous n’avez pas passé cette commande, ignorez cet e-mail.'
  };
  return { sujet: t.titre + ' | NUB DI', html: gabarit(t.titre, paragraphe(t.intro) + tableau(c, en) + paragraphe(t.suite) + paragraphe(t.paiement), echapper(t.pied), en ? 'en' : 'fr'),
    texte: [t.titre, '', t.intro, '', enTexte(c, en), '', t.suite, t.paiement, '', t.pied].join('\n') };
}
/* Renvoie vrai si Resend a accepté l'e-mail. Un échec ne bloque jamais la commande : l'admin l'affiche. */
async function envoyer(env: Env, a: string, m: Message, repondreA: string | null, cle: string) {
  const secret = env('RESEND_API_KEY'), de = env('EMAIL_EXPEDITEUR');
  if (!secret || !de || !a) { console.error('E-mail non envoyé : secret manquant'); return false; }
  try {
    const r = await fetch('https://api.resend.com/emails', { method: 'POST', signal: AbortSignal.timeout(10000),
      headers: { Authorization: 'Bearer ' + secret, 'Content-Type': 'application/json', 'Idempotency-Key': cle },
      body: JSON.stringify({ from: de, to: [a], subject: m.sujet, html: m.html, text: m.texte, ...(repondreA ? { reply_to: repondreA } : {}) }) });
    if (!r.ok) console.error('Resend', r.status, (await r.text()).slice(0, 200));
    return r.ok;
  } catch (e) { console.error('Resend', (e as Error).message); return false; }
}

/* ---------- Paiement Wave (https://docs.wave.com/checkout) ---------- */
async function hmac(secret: string, texte: string) {
  const e = new TextEncoder(), cle = await crypto.subtle.importKey('raw', e.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return Array.from(new Uint8Array(await crypto.subtle.sign('HMAC', cle, e.encode(texte)))).map((x) => x.toString(16).padStart(2, '0')).join('');
}
function identiques(a: string, b: string) { // durée constante : ne révèle pas où la signature diffère
  if (a.length !== b.length) return false;
  let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}
type Session = { id: string; amount: string; currency: string; client_reference: string | null; checkout_status: string; payment_status: string; transaction_id?: string; wave_launch_url: string };
async function wave(env: Env, methode: string, chemin: string, corps?: unknown): Promise<Session> {
  const cle = env('WAVE_API_KEY'); if (!cle) throw new Refus(503, 'Paiement Wave indisponible');
  const brut = corps === undefined ? '' : JSON.stringify(corps), signature = env('WAVE_SIGNING_SECRET'), t = Math.floor(Date.now() / 1000);
  const entetes: Record<string, string> = { Authorization: 'Bearer ' + cle };
  if (brut) entetes['Content-Type'] = 'application/json';
  if (signature) entetes['Wave-Signature'] = `t=${t},v1=${await hmac(signature, t + brut)}`;
  let r: Response;
  try { r = await fetch('https://api.wave.com/v1/checkout/sessions' + chemin, { method: methode, headers: entetes, body: brut || undefined, signal: AbortSignal.timeout(15000) }); }
  catch (e) { console.error('Wave', (e as Error).message); throw new Refus(502, 'Wave ne répond pas'); }
  if (!r.ok) { console.error('Wave', r.status, (await r.text()).slice(0, 300)); throw new Refus(502, 'Wave a refusé la demande'); }
  return await r.json();
}
/* Lien de paiement d'une commande. Une session encore ouverte est reprise : jamais deux paiements possibles en même temps. */
async function lienWave(c: Commande, origine: string, b: ReturnType<typeof base>, env: Env): Promise<{ paye: boolean; lien?: string }> {
  if (c.paiement_statut !== 'attente') return { paye: c.paiement_statut === 'paye' };
  let s: Session | null = c.wave_session ? await wave(env, 'GET', '/' + encodeURIComponent(c.wave_session)) : null;
  if (s?.payment_status === 'succeeded') return { paye: await paiementRecu(s, b, env) };
  if (!s || s.checkout_status !== 'open') {
    const retour = origine + (RACINES[origine] || '/') + '?paiement='; // aucun numéro de commande dans l'adresse
    s = await wave(env, 'POST', '', { amount: String(c.total), currency: 'XOF', client_reference: c.id, success_url: retour + 'ok', error_url: retour + 'echec' });
    await b.appel('PATCH', 'commandes?id=eq.' + c.id, { wave_session: s.id }, 'return=minimal');
  }
  if (!/^https:\/\/pay\.wave\.com\//.test(s.wave_launch_url)) throw new Refus(502, 'Lien Wave inattendu');
  return { paye: false, lien: s.wave_launch_url };
}
/* Un paiement réussi, annoncé par Wave ou relu chez Wave. Renvoie vrai si la commande est payée. */
async function paiementRecu(s: Session, b: ReturnType<typeof base>, env: Env): Promise<boolean> {
  const id = String(s.client_reference || '');
  if (s.payment_status !== 'succeeded' || !UUID.test(id)) return false; // autre encaissement du même compte Wave
  const [avant]: Commande[] = await b.appel('GET', 'commandes?select=*&id=eq.' + id);
  if (!avant) { console.error('Paiement Wave sans commande', s.id); return false; }
  const transaction = ligneSimple(s.transaction_id, 40), boutique = env('EMAIL_BOUTIQUE') || '';
  const alerter = (sujet: string, detail: string) => envoyer(env, boutique, { sujet, html: gabarit(sujet, paragraphe(detail), 'Ouvrez votre compte Wave Business pour vérifier.', 'fr'), texte: sujet + '\n\n' + detail }, null, id + '-alerte-' + (transaction || s.id));
  if (s.currency !== 'XOF' || Number(s.amount) !== avant.total) {
    const [c] = await b.appel('PATCH', `commandes?id=eq.${id}&paiement_statut=eq.attente`, { paiement_statut: 'a_verifier', wave_transaction: transaction });
    if (c) await alerter(`Paiement à vérifier, commande n° ${avant.numero}`, `Wave annonce ${ligneSimple(s.amount, 12)} ${ligneSimple(s.currency, 3)}, mais le total est de ${argent(avant.total)}.`);
    return false;
  }
  // Seul le premier message change la ligne : Wave peut répéter le même message sans provoquer un second e-mail
  const [c]: Commande[] = await b.appel('PATCH', `commandes?id=eq.${id}&paiement_statut=neq.paye`, { paiement_statut: 'paye', paye_le: new Date().toISOString(), wave_transaction: transaction });
  if (!c) {
    if (transaction && avant.wave_transaction && avant.wave_transaction !== transaction) await alerter(`Second paiement, commande n° ${avant.numero}`, `Un second paiement Wave est arrivé pour cette commande (transaction ${transaction}). Il faut sans doute le rembourser.`);
    return true;
  }
  const [okBoutique, okCliente] = await Promise.all([envoyer(env, boutique, emailBoutique(c, null), c.email, id + '-boutique'),
    c.email ? envoyer(env, c.email, emailCliente(c, false), boutique, id + '-recue') : false]);
  await b.appel('PATCH', 'commandes?id=eq.' + id, { emails: { ...c.emails, boutique: okBoutique, ...(c.email ? { recue: okCliente } : {}) } }, 'return=minimal');
  return true;
}
/* Message envoyé par Wave (webhook) : accepté seulement avec la bonne signature, et vieux de 5 minutes au plus */
async function messageWave(brut: string, signature: string, env: Env) {
  const secret = env('WAVE_WEBHOOK_SECRET'); if (!secret) throw new Refus(503, 'Non configuré');
  const parts = signature.split(',').map((x) => x.trim().split('=')), t = parts.find((x) => x[0] === 't')?.[1] || '';
  if (!/^\d{9,12}$/.test(t) || Math.abs(Date.now() / 1000 - Number(t)) > 300) throw new Refus(401, 'Signature refusée');
  const attendue = await hmac(secret, t + brut);
  if (!parts.some((x) => x[0] === 'v1' && identiques(x[1] || '', attendue))) throw new Refus(401, 'Signature refusée');
  let m: { type?: string; data?: Session }; try { m = JSON.parse(brut); } catch { throw new Refus(400, 'Demande illisible'); }
  if (m.type === 'checkout.session.completed' && m.data) await paiementRecu(m.data, base(env), env);
  return { ok: true };
}
/* La cliente revient de Wave : on dit seulement si c'est payé. L'identifiant, impossible à deviner, est resté dans son navigateur. */
async function suivi(d: Record<string, unknown>, env: Env) {
  const id = String(d.id || ''); if (!UUID.test(id)) throw new Refus(400, 'Demande incorrecte');
  const b = base(env), [c]: Commande[] = await b.appel('GET', 'commandes?select=*&id=eq.' + id);
  if (!c) throw new Refus(404, 'Commande introuvable');
  let paye = c.paiement_statut === 'paye';
  if (c.paiement_statut === 'attente' && c.wave_session) paye = await paiementRecu(await wave(env, 'GET', '/' + encodeURIComponent(c.wave_session)), b, env);
  return { ok: true, numero: c.numero, paye };
}

/* ---------- Une cliente passe commande ---------- */
async function nouvelleCommande(d: Record<string, unknown>, req: Request, env: Env, origine: string) {
  if (d.site) return { ok: true }; // champ piège, invisible : seul un robot le remplit
  const id = String(d.id || ''), nom = ligneSimple(d.nom, 160), telephone = ligneSimple(d.tel, 30), adresse = ligneSimple(d.adresse, 500);
  const cadeau = ligneSimple(d.cadeau, 200) || null;
  const email = ligneSimple(d.email, 254).toLowerCase(), zone = Object.hasOwn(ZONES, String(d.zone)) ? ZONES[String(d.zone)] : null;
  if (!UUID.test(id) || !nom || !adresse || !zone) throw new Refus(400, 'Commande incomplète');
  if (!/^\+?[\d\s().-]+$/.test(telephone) || telephone.replace(/\D/g, '').length < 8) throw new Refus(400, 'Téléphone incorrect');
  if (email && !EMAIL.test(email)) throw new Refus(400, 'E-mail incorrect');
  if (!Array.isArray(d.lignes) || !d.lignes.length || d.lignes.length > 30) throw new Refus(400, 'Panier incorrect');

  const enLigne = d.paiement === 'wave-en-ligne';
  if (enLigne && !env('WAVE_API_KEY')) throw new Refus(503, 'Paiement Wave indisponible');

  const b = base(env);
  const ip = (req.headers.get('x-forwarded-for') || '').split(',')[0].trim(), ip_hash = await empreinte(b.cle + '|' + ip);
  const dejaFaite = async () => {
    const [c]: Commande[] = await b.appel('GET', 'commandes?select=*&id=eq.' + id); if (!c) return null;
    return { ok: true, numero: c.numero, deja: true, ...(enLigne ? await lienWave(c, origine, b, env) : {}) };
  };
  const deja = await dejaFaite(); if (deja) return deja; // même commande renvoyée : ni doublon, ni second e-mail
  const [parIp, parJour] = await Promise.all([b.compter(`ip_hash=eq.${ip_hash}&cree_le=gte.${ilYa(1)}`), b.compter(`cree_le=gte.${ilYa(24)}`)]);
  if (parIp >= MAX_PAR_IP_HEURE || parJour >= MAX_PAR_JOUR) throw new Refus(429, 'Trop de commandes, réessayez plus tard');

  // Prix de livraison choisi dans l'admin (Réglages), sinon celui de ZONES
  const [reglages] = await b.appel('GET', 'reglages?select=frais&limit=1').catch(() => []);
  const choisi = reglages?.frais?.[String(d.zone)], frais = Number.isInteger(choisi) && choisi >= 0 && choisi <= 100000 ? choisi : zone[1];
  const sacs = await b.appel('GET', 'sacs?select=id,nom,prix,variantes&visible=eq.true');
  const lignes = d.lignes.map((x: Record<string, unknown>) => {
    const s = sacs.find((y: { id: string }) => y.id === x?.sac), v = s?.variantes.find((y: { nom: string }) => y.nom === x.couleur), qte = Number(x?.qte);
    if (!v || v.epuise) throw new Refus(409, 'Un sac n’est plus disponible');
    if (!Number.isInteger(qte) || qte < 1 || qte > 99) throw new Refus(400, 'Quantité incorrecte');
    return { sac: s.id, nom: s.nom, couleur: v.nom, qte, prix: s.prix };
  });
  const sous_total = lignes.reduce((t: number, x: Ligne) => t + x.prix * x.qte, 0);
  let c: Commande;
  try {
    [c] = await b.appel('POST', 'commandes', { id, nom, telephone, email: email || null, commune: zone[0], adresse, lignes, sous_total, livraison: frais, total: sous_total + frais, cadeau,
      paiement: enLigne || d.paiement === 'wave' ? 'wave' : 'livraison', paiement_statut: enLigne ? 'attente' : 'aucun', langue: d.langue === 'en' ? 'en' : 'fr', ip_hash });
  } catch (e) { if ((e as { code?: number }).code === 409) return await dejaFaite() || { ok: true, deja: true }; throw e; }
  if (enLigne) return { ok: true, numero: c.numero, ...await lienWave(c, origine, b, env) }; // les e-mails partiront une fois le paiement reçu

  const boutique = env('EMAIL_BOUTIQUE') || '', affiche = Number.isInteger(d.total) ? Number(d.total) : null;
  const tropPourCetEmail = !!email && await b.compter(`email=eq.${encodeURIComponent(email)}&cree_le=gte.${ilYa(24)}`) > MAX_PAR_EMAIL_JOUR;
  const [okBoutique, okCliente] = await Promise.all([
    envoyer(env, boutique, emailBoutique(c, affiche), email || null, id + '-boutique'),
    email && !tropPourCetEmail ? envoyer(env, email, emailCliente(c, false), boutique, id + '-recue') : false]);
  const emails = { boutique: okBoutique, ...(email ? { recue: okCliente } : {}) };
  // Rangement : suivi des e-mails, et suppression des commandes et des empreintes trop anciennes (voir confidentialite.html)
  const limite = new Date(); limite.setMonth(limite.getMonth() - MOIS_CONSERVATION);
  await Promise.allSettled([b.appel('PATCH', 'commandes?id=eq.' + id, { emails }, 'return=minimal'),
    b.appel('DELETE', 'commandes?cree_le=lt.' + limite.toISOString(), undefined, 'return=minimal'),
    b.appel('PATCH', `commandes?ip_hash=not.is.null&cree_le=lt.${ilYa(48)}`, { ip_hash: null }, 'return=minimal')]);
  return { ok: true, numero: c.numero, email: okCliente };
}

/* ---------- L'admin change le statut, ou renvoie l'e-mail de confirmation ---------- */
async function changerStatut(d: Record<string, unknown>, req: Request, env: Env) {
  const b = base(env), jeton = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  const u = jeton ? await b.utilisateur(jeton) : null;
  if (!u?.id || !UUID.test(u.id) || !(await b.appel('GET', 'admins?select=user_id&user_id=eq.' + u.id)).length) throw new Refus(403, 'Réservé à l’administration');
  const id = String(d.id || ''), statut = String(d.statut || ''), renvoi = d.renvoyer === true;
  if (d.verifier === true) return await suivi(d, env); // « Vérifier le paiement » dans l'admin
  if (!UUID.test(id) || (!renvoi && !STATUTS.includes(statut))) throw new Refus(400, 'Demande incorrecte');
  // Le filtre « statut différent » évite deux e-mails si on touche deux fois le bouton
  const [c]: Commande[] = renvoi ? await b.appel('GET', `commandes?select=*&id=eq.${id}&statut=eq.confirmee`)
    : await b.appel('PATCH', `commandes?id=eq.${id}&statut=neq.${statut}`, { statut, modifie_le: new Date().toISOString() });
  if (!c) return { ok: true, change: false };
  if (!c.email || (!renvoi && (statut !== 'confirmee' || c.emails?.confirmee))) return { ok: true, change: true };
  const parti = await envoyer(env, c.email, emailCliente(c, true), env('EMAIL_BOUTIQUE') || null, id + '-confirmee' + (renvoi ? '-' + Date.now() : ''));
  await b.appel('PATCH', 'commandes?id=eq.' + id, { emails: { ...c.emails, confirmee: parti } }, 'return=minimal');
  return { ok: true, change: true, email: parti };
}

export async function traiter(req: Request, env: Env): Promise<Response> {
  const origine = req.headers.get('origin') || '', permis = SITES.concat((env('SITES_AUTORISES') || '').split(',').map((x) => x.trim()).filter(Boolean));
  const entetes: Record<string, string> = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', Vary: 'Origin' };
  if (permis.includes(origine)) { entetes['Access-Control-Allow-Origin'] = origine; entetes['Access-Control-Allow-Headers'] = 'authorization, x-client-info, apikey, content-type'; entetes['Access-Control-Allow-Methods'] = 'POST, OPTIONS'; }
  const rep = (statut: number, corps: unknown) => new Response(JSON.stringify(corps), { status: statut, headers: entetes });
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: entetes });
  if (req.method !== 'POST') return rep(405, { erreur: 'Méthode refusée' });
  const signature = req.headers.get('wave-signature'); // les messages de Wave viennent d'un serveur, sans « origin »
  if (!signature && !permis.includes(origine)) return rep(403, { erreur: 'Site non autorisé' });
  try {
    const brut = await req.text(); if (brut.length > 20000) throw new Refus(413, 'Demande trop longue');
    if (signature) return rep(200, await messageWave(brut, signature, env));
    let d: Record<string, unknown>;
    try { d = JSON.parse(brut); } catch { throw new Refus(400, 'Demande illisible'); }
    if (!d || typeof d !== 'object') throw new Refus(400, 'Demande illisible');
    return rep(200, d.action === 'statut' ? await changerStatut(d, req, env) : d.action === 'suivi' ? await suivi(d, env) : await nouvelleCommande(d, req, env, origine));
  } catch (e) {
    if (e instanceof Refus) return rep(e.statut, { erreur: e.message });
    console.error((e as Error).message); return rep(500, { erreur: 'Erreur du serveur' });
  }
}

// deno-lint-ignore no-explicit-any
const deno = (globalThis as any).Deno;
if (deno?.serve) deno.serve((req: Request) => traiter(req, (k) => deno.env.get(k)));
