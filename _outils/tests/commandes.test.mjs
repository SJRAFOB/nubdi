// Teste la fonction « commandes » sans Supabase ni Resend : fausse base, faux envoi d'e-mails.
// À lancer depuis le dossier du site :  node --test _outils/tests/commandes.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { createHmac } from 'node:crypto';
import { traiter, ZONES, emailCliente, numeroWhatsapp } from '../../supabase/functions/commandes/index.ts';

const ADMIN = '11111111-1111-4111-8111-111111111111';
const id = n => `22222222-2222-4222-8222-${String(n).padStart(12, '0')}`;
const env = { SUPABASE_URL: 'https://base.test', SUPABASE_SECRET_KEYS: '{"default":"sb_secret_x"}', RESEND_API_KEY: 're_x', EMAIL_BOUTIQUE: 'boutique@exemple.com', EMAIL_EXPEDITEUR: 'NUB DI <commandes@exemple.com>',
  WAVE_API_KEY: 'wave_x', WAVE_SIGNING_SECRET: 'signe', WAVE_WEBHOOK_SECRET: 'webhook' };
let commandes, mails, resendOk, sessions, waveOk, frais;
const signer = (secret, texte, t = Math.floor(Date.now() / 1000)) => `t=${t},v1=${createHmac('sha256', secret).update(t + texte).digest('hex')}`;

globalThis.fetch = async (u, o = {}) => {
  const url = new URL(u), h = o.headers || {}, json = (x, s = 200, e = {}) => new Response(JSON.stringify(x), { status: s, headers: e });
  if (url.host === 'api.resend.com') { if (!resendOk) return json({}, 500); mails.push({ ...JSON.parse(o.body), cle: h['Idempotency-Key'] }); return json({ id: 'x' }); }
  if (url.host === 'api.wave.com') {
    assert.equal(h.Authorization, 'Bearer wave_x'); assert.equal(h['Wave-Signature'], signer('signe', o.body || '', h['Wave-Signature'].match(/t=(\d+)/)[1]));
    if (!waveOk) return json({ code: 'x' }, 500);
    if (o.method === 'POST') { const s = { id: 'cos-' + (sessions.length + 1), checkout_status: 'open', payment_status: 'processing', ...JSON.parse(o.body) }; s.wave_launch_url = 'https://pay.wave.com/c/' + s.id; sessions.push(s); return json(s); }
    return json(sessions.find(s => url.pathname.endsWith('/' + s.id)));
  }
  assert.equal(h.apikey, 'sb_secret_x');
  if (url.pathname === '/auth/v1/user') return h.Authorization === 'Bearer admin' ? json({ id: ADMIN }) : h.Authorization === 'Bearer autre' ? json({ id: id(999) }) : json({}, 401);
  assert.equal(h.Authorization, undefined, 'une clé sb_secret ne va jamais dans Authorization');
  const table = url.pathname.split('/').pop(), q = url.searchParams;
  if (table === 'admins') return json(q.get('user_id') === 'eq.' + ADMIN ? [{ user_id: ADMIN }] : []);
  if (table === 'sacs') return json([{ id: 'elya', nom: 'ÉLYA', prix: 22500, variantes: [{ nom: 'Gris' }, { nom: 'Noir', epuise: true }] }]);
  if (table === 'reglages') return frais === 'panne' ? json({}, 500) : json([{ frais }]);
  const garde = c => [...q].every(([k, v]) => { if (k === 'select' || k === 'limit') return true; const [, op, x] = v.match(/^(eq|neq|gte|lt|not)\.(.*)$/); const y = c[k];
    return op === 'eq' ? String(y) === x : op === 'neq' ? String(y) !== x : op === 'gte' ? y >= x : op === 'lt' ? y < x : y != null; });
  const l = commandes.filter(garde), m = o.method || 'GET';
  if (m === 'POST') { const c = { numero: 1001 + commandes.length, statut: 'nouvelle', emails: {}, wave_session: null, wave_transaction: null, cree_le: new Date().toISOString(), ...JSON.parse(o.body) }; commandes.push(c); return json([c], 201); }
  if (m === 'PATCH') { l.forEach(c => Object.assign(c, JSON.parse(o.body))); return json(l); }
  if (m === 'DELETE') { commandes = commandes.filter(c => !l.includes(c)); return json([]); }
  return json(l, 200, { 'content-range': `0-0/${l.length}` });
};
console.error = () => {};
const appel = async (corps, { origine = 'https://nub-di.com', jeton, ip = '1.1.1.1', methode = 'POST' } = {}) => {
  const r = await traiter(new Request('https://base.test/functions/v1/commandes', { method: methode, headers: { origin: origine, 'x-forwarded-for': ip, ...(jeton ? { authorization: 'Bearer ' + jeton } : {}) }, body: methode === 'POST' ? (typeof corps === 'string' ? corps : JSON.stringify(corps)) : undefined }), k => env[k]);
  const t = await r.text(); return { s: r.status, h: r.headers, d: t ? JSON.parse(t) : null };
};
const cmd = (n = 1, plus = {}) => ({ id: id(n), nom: 'Awa Test', tel: '07 00 00 00 00', email: 'awa@exemple.com', zone: 'koumassi', adresse: 'Près de la pharmacie', lignes: [{ sac: 'elya', couleur: 'Gris', qte: 2 }], total: 47000, paiement: 'livraison', langue: 'fr', ...plus });
test.beforeEach(() => { commandes = []; mails = []; resendOk = true; sessions = []; waveOk = true; frais = {}; });

test('les communes et les prix sont ceux du site', () => {
  const w = {}; vm.runInNewContext(fs.readFileSync('assets/js/config.js', 'utf8'), { window: w }); const L = w.NUBDI_CONFIG.livraison;
  assert.deepEqual({ ...ZONES }, Object.fromEntries(L.zones.map(z => [z.id, [z.libelle, L.frais[z.id]]])));
});
test('une commande : enregistrée, un e-mail à la boutique, un à la cliente', async () => {
  const r = await appel(cmd());
  assert.deepEqual([r.s, r.d], [200, { ok: true, numero: 1001, email: true }]);
  assert.equal(commandes[0].total, 47000); assert.deepEqual(commandes[0].emails, { boutique: true, recue: true });
  assert.deepEqual(mails.map(m => m.to[0]), ['boutique@exemple.com', 'awa@exemple.com']);
  assert.equal(mails[0].reply_to, 'awa@exemple.com'); assert.match(mails[0].html, /wa\.me\/2250700000000/); assert.doesNotMatch(mails[0].text, /Attention/);
  assert.match(mails[1].subject, /bien reçu votre commande n° 1001/); assert.match(mails[1].text, /47 000 F CFA/);
});
test('sans e-mail : seule la boutique est prévenue', async () => { await appel(cmd(1, { email: '' })); assert.deepEqual(mails.map(m => m.to[0]), ['boutique@exemple.com']); });
test('le prix du navigateur est ignoré, et la boutique est avertie', async () => {
  await appel(cmd(1, { total: 10, lignes: [{ sac: 'elya', couleur: 'Gris', qte: 1, prix: 1 }] }));
  assert.equal(commandes[0].total, 24500); assert.match(mails[0].text, /Attention : la cliente a vu un total de 10 F CFA/);
});
test('la même commande renvoyée ne fait ni doublon ni second e-mail', async () => { await appel(cmd()); const r = await appel(cmd()); assert.equal(r.d.numero, 1001); assert.equal(commandes.length, 1); assert.equal(mails.length, 2); });
test('demandes refusées', async () => {
  for (const [plus, s] of [[{ zone: 'paris' }, 400], [{ zone: 'constructor' }, 400], [{ nom: ' ' }, 400], [{ tel: 'abc' }, 400], [{ email: 'a@b' }, 400], [{ email: 'a@b.com,c@d.com' }, 400], [{ lignes: [] }, 400], [{ lignes: [null] }, 409],
    [{ lignes: [{ sac: 'elya', couleur: 'Noir', qte: 1 }] }, 409], [{ lignes: [{ sac: 'elya', couleur: 'Gris', qte: -1 }] }, 400], [{ id: 'x' }, 400]]) assert.equal((await appel(cmd(1, plus))).s, s, JSON.stringify(plus));
  assert.equal((await appel(cmd(), { origine: 'https://pirate.test' })).s, 403); assert.equal((await appel('{oups')).s, 400); assert.equal((await appel('null')).s, 400);
  assert.equal((await appel('x'.repeat(20001))).s, 413); assert.equal((await appel(null, { methode: 'GET' })).s, 405); assert.equal(commandes.length + mails.length, 0);
});
test('un robot qui remplit le champ caché ne déclenche rien', async () => { assert.equal((await appel(cmd(1, { site: 'x' }))).s, 200); assert.equal(commandes.length + mails.length, 0); });
test('limites contre les envois en masse', async () => {
  for (let i = 1; i <= 5; i++) assert.equal((await appel(cmd(i))).s, 200);
  assert.equal((await appel(cmd(6))).s, 429); assert.equal((await appel(cmd(7), { ip: '2.2.2.2' })).s, 200);
  assert.equal(mails.filter(m => m.to[0] === 'awa@exemple.com').length, 3, 'trois e-mails par jour au plus à la même adresse');
});
test('aucun texte libre dans l’e-mail à la cliente, et tout est échappé pour la boutique', async () => {
  await appel(cmd(1, { nom: '<b>http://arnaque.test</b>', adresse: '"><img src=x>\nBcc: x' }));
  assert.doesNotMatch(mails[1].html + mails[1].text + mails[1].subject, /arnaque|img src/); assert.doesNotMatch(mails[0].html, /<b>http|<img/); assert.doesNotMatch(mails[0].subject, /\n/);
});
test('si l’e-mail échoue, la commande est gardée et l’échec est noté', async () => { resendOk = false; const r = await appel(cmd()); assert.deepEqual([r.s, r.d.numero, r.d.email], [200, 1001, false]); assert.deepEqual(commandes[0].emails, { boutique: false, recue: false }); });
test('seul l’admin confirme, et un seul e-mail de confirmation part', async () => {
  await appel(cmd()); mails = []; const conf = { action: 'statut', id: id(1), statut: 'confirmee' };
  for (const jeton of [undefined, 'faux', 'autre']) assert.equal((await appel(conf, { jeton })).s, 403);
  assert.equal(commandes[0].statut, 'nouvelle'); assert.equal(mails.length, 0);
  assert.equal((await appel(conf, { jeton: 'admin' })).d.email, true); assert.equal((await appel(conf, { jeton: 'admin' })).d.change, false);
  assert.equal(mails.length, 1); assert.match(mails[0].subject, /est confirmée/); assert.equal(commandes[0].emails.confirmee, true);
  await appel({ ...conf, statut: 'livree' }, { jeton: 'admin' }); assert.equal(mails.length, 1);
  assert.equal((await appel({ ...conf, statut: 'x' }, { jeton: 'admin' })).s, 400);
});
test('renvoi d’une confirmation qui avait échoué', async () => {
  await appel(cmd()); resendOk = false; await appel({ action: 'statut', id: id(1), statut: 'confirmee' }, { jeton: 'admin' }); assert.equal(commandes[0].emails.confirmee, false);
  resendOk = true; mails = []; assert.equal((await appel({ action: 'statut', id: id(1), renvoyer: true }, { jeton: 'admin' })).d.email, true); assert.equal(mails.length, 1);
});
test('les commandes de plus de 12 mois sont supprimées, les empreintes après 48 h', async () => {
  const vieux = j => new Date(Date.now() - j * 86400000).toISOString();
  commandes.push({ id: id(90), cree_le: vieux(400), ip_hash: 'a' }, { id: id(91), cree_le: vieux(3), ip_hash: 'b' }); await appel(cmd());
  assert.deepEqual(commandes.map(c => c.id), [id(91), id(1)]); assert.equal(commandes[0].ip_hash, null); assert.ok(commandes[1].ip_hash);
});
test('anglais, numéros et réponse OPTIONS', async () => {
  await appel(cmd(1, { langue: 'en' })); assert.match(mails[1].subject, /received your order/); assert.match(mails[1].text, /47,000 F CFA/); assert.match(emailCliente(commandes[0], true).sujet, /is confirmed/);
  assert.equal(numeroWhatsapp('+225 07 19 93 06 61'), '2250719930661'); assert.equal(numeroWhatsapp('0719930661'), '2250719930661'); assert.equal(numeroWhatsapp('0033612345678'), '33612345678');
  const o = await appel(null, { methode: 'OPTIONS' }); assert.equal(o.s, 204); assert.equal(o.h.get('access-control-allow-origin'), 'https://nub-di.com');
});

test('prix de livraison : celui des réglages, sinon celui du site', async () => {
  frais = { koumassi: 2500 }; await appel(cmd(1)); assert.deepEqual([commandes[0].livraison, commandes[0].total], [2500, 47500]);
  for (const [i, f] of [{ cocody: 1 }, { koumassi: -5 }, { koumassi: '0' }, { koumassi: 1.5 }, 'panne'].entries()) { frais = f; await appel(cmd(i + 2), { ip: '3.3.3.' + i }); assert.equal(commandes[i + 1].livraison, 2000); }
});
test('cadeau : dit à la boutique, jamais repris dans l’e-mail à la cliente', async () => {
  await appel(cmd(1, { cadeau: 'Joyeux anniversaire <b>Awa</b>' })); assert.match(mails[0].text, /Cadeau : Joyeux anniversaire/); assert.doesNotMatch(mails[0].html, /<b>Awa/); assert.doesNotMatch(mails[1].html + mails[1].text, /anniversaire/);
  await appel(cmd(2)); assert.equal(commandes[1].cadeau, null);
});

/* ---------- Paiement Wave ---------- */
const cmdWave = (n = 1, plus = {}) => cmd(n, { paiement: 'wave-en-ligne', ...plus });
const payer = (s, n = 1) => Object.assign(s, { checkout_status: 'complete', payment_status: 'succeeded', transaction_id: 'T' + n });
const deWave = async (s, { secret = 'webhook', t, type = 'checkout.session.completed', signature } = {}) => {
  const brut = JSON.stringify({ id: 'AE', type, data: s });
  const r = await traiter(new Request('https://base.test/f', { method: 'POST', headers: { 'wave-signature': signature ?? signer(secret, brut, t) }, body: brut }), k => env[k]); return r.status;
};
test('Wave : lien de paiement au bon montant, aucun e-mail avant le paiement', async () => {
  const r = await appel(cmdWave(1, { total: 10 })); assert.deepEqual(r.d, { ok: true, numero: 1001, paye: false, lien: 'https://pay.wave.com/c/cos-1' });
  assert.equal(sessions[0].amount, '47000'); assert.equal(sessions[0].client_reference, id(1)); assert.equal(sessions[0].success_url, 'https://nub-di.com/?paiement=ok');
  assert.equal(commandes[0].paiement_statut, 'attente'); assert.equal(mails.length, 0);
  await appel(cmdWave(2), { origine: 'https://sjrafob.github.io' }); assert.equal(sessions[1].error_url, 'https://sjrafob.github.io/nubdi/?paiement=echec');
});
test('Wave : paiement reçu, e-mails une seule fois même si Wave répète', async () => {
  await appel(cmdWave()); payer(sessions[0]); assert.equal(await deWave(sessions[0]), 200); assert.equal(await deWave(sessions[0]), 200);
  assert.equal(commandes[0].paiement_statut, 'paye'); assert.equal(commandes[0].wave_transaction, 'T1'); assert.equal(mails.length, 2);
  assert.match(mails[0].text, /Payé par Wave \(transaction T1\)/); assert.match(mails[1].text, /rien à payer à la livraison/);
});
test('Wave : faux messages refusés', async () => {
  await appel(cmdWave()); const faux = { ...sessions[0], payment_status: 'succeeded' }, vieux = Math.floor(Date.now() / 1000) - 400;
  for (const o of [{ secret: 'autre' }, { t: vieux }, { signature: 'n’importe'.replace('’', '') }, { signature: 't=1,v1=' }]) assert.equal(await deWave(faux, o), 401);
  assert.equal(commandes[0].paiement_statut, 'attente'); assert.equal(mails.length, 0);
  assert.equal(await deWave(faux, { type: 'checkout.session.payment_failed' }), 200); assert.equal(commandes[0].paiement_statut, 'attente');
});
test('Wave : la signature de l’exemple officiel est reconnue par le même calcul', () => {
  const corps = '{"id": "AE_ijzo7oGgrlM7", "type": "checkout.session.completed", "data": {"id": "cos-1b01sghpg100j", "amount": "100", "checkout_status": "complete", "client_reference": null, "currency": "XOF", "error_url": "https://example.com/error", "last_payment_error": null, "business_name": "Annas Apiaries", "payment_status": "succeeded", "success_url": "https://example.com/success", "wave_launch_url": "https://pay.wave.com/c/cos-1b01sghpg100j?a=100&c=XOF&m=Annas%20Apiaries", "when_completed": "2022-11-08T15:05:45Z", "when_created": "2022-11-08T15:05:32Z", "when_expires": "2022-11-09T15:05:32Z", "transaction_id": "TCN4Y4ZC3FM"}}';
  assert.equal(signer('wave_sn_WHS_xz4m6g8rjs9bshxy05xj4khcvjv7j3hcp4fbpvv6met0zdrjvezg', corps, 1667920421), 't=1667920421,v1=53c971695230e9c51b1030d673eee76e70bbcdf8a7c5b8c1d44e0b8b1329647b');
});
test('Wave : un mauvais montant n’est jamais accepté comme payé', async () => {
  await appel(cmdWave()); payer(sessions[0]).amount = '100'; await deWave(sessions[0]);
  assert.equal(commandes[0].paiement_statut, 'a_verifier'); assert.equal(mails.length, 1); assert.match(mails[0].subject, /Paiement à vérifier/);
});
test('Wave : second paiement signalé, encaissement étranger ignoré', async () => {
  await appel(cmdWave()); payer(sessions[0]); await deWave(sessions[0]); mails = [];
  await deWave({ ...sessions[0], id: 'cos-9', transaction_id: 'T9' }); assert.match(mails[0].subject, /Second paiement/);
  assert.equal(await deWave({ ...sessions[0], client_reference: null }), 200); assert.equal(await deWave({ ...sessions[0], client_reference: id(77) }), 200); assert.equal(mails.length, 1);
});
test('Wave : réessayer reprend la session ouverte, ou en crée une si elle a expiré', async () => {
  await appel(cmdWave()); assert.equal((await appel(cmdWave())).d.lien, 'https://pay.wave.com/c/cos-1'); assert.equal(sessions.length, 1);
  sessions[0].checkout_status = 'expired'; assert.equal((await appel(cmdWave())).d.lien, 'https://pay.wave.com/c/cos-2'); assert.equal(commandes.length, 1);
  payer(sessions[1]); assert.equal((await appel(cmdWave())).d.paye, true); assert.equal(sessions.length, 2);
});
test('Wave : au retour, le serveur vérifie lui-même si le message de Wave s’est perdu', async () => {
  await appel(cmdWave()); const suivi = () => appel({ action: 'suivi', id: id(1) });
  assert.deepEqual((await suivi()).d, { ok: true, numero: 1001, paye: false }); payer(sessions[0]);
  assert.deepEqual((await suivi()).d, { ok: true, numero: 1001, paye: true }); await deWave(sessions[0]); assert.equal(mails.length, 2);
  assert.equal((await appel({ action: 'suivi', id: id(55) })).s, 404);
});
test('Wave : panne ou clé absente, la cliente reçoit une erreur et rien n’est payé', async () => {
  waveOk = false; assert.equal((await appel(cmdWave())).s, 502); assert.equal(commandes[0].paiement_statut, 'attente'); waveOk = true; assert.ok((await appel(cmdWave())).d.lien);
  const cle = env.WAVE_API_KEY; env.WAVE_API_KEY = ''; assert.equal((await appel(cmdWave(2))).s, 503); env.WAVE_API_KEY = cle; assert.equal(commandes.length, 1);
});
test('Wave : « Vérifier le paiement » est réservé à l’admin', async () => {
  await appel(cmdWave()); payer(sessions[0]); const v = { action: 'statut', id: id(1), verifier: true };
  assert.equal((await appel(v)).s, 403); assert.equal((await appel(v, { jeton: 'admin' })).d.paye, true);
});
