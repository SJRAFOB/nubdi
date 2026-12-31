// Teste la fonction « commandes » sans Supabase ni Resend : fausse base, faux envoi d'e-mails.
// À lancer depuis le dossier du site :  node --test _outils/tests/commandes.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { traiter, ZONES, emailCliente, numeroWhatsapp } from '../../supabase/functions/commandes/index.ts';

const ADMIN = '11111111-1111-4111-8111-111111111111';
const id = n => `22222222-2222-4222-8222-${String(n).padStart(12, '0')}`;
const env = { SUPABASE_URL: 'https://base.test', SUPABASE_SECRET_KEYS: '{"default":"sb_secret_x"}', RESEND_API_KEY: 're_x', EMAIL_BOUTIQUE: 'boutique@exemple.com', EMAIL_EXPEDITEUR: 'NUB DI <commandes@exemple.com>' };
let commandes, mails, resendOk;

globalThis.fetch = async (u, o = {}) => {
  const url = new URL(u), h = o.headers || {}, json = (x, s = 200, e = {}) => new Response(JSON.stringify(x), { status: s, headers: e });
  if (url.host === 'api.resend.com') { if (!resendOk) return json({}, 500); mails.push({ ...JSON.parse(o.body), cle: h['Idempotency-Key'] }); return json({ id: 'x' }); }
  assert.equal(h.apikey, 'sb_secret_x');
  if (url.pathname === '/auth/v1/user') return h.Authorization === 'Bearer admin' ? json({ id: ADMIN }) : h.Authorization === 'Bearer autre' ? json({ id: id(999) }) : json({}, 401);
  assert.equal(h.Authorization, undefined, 'une clé sb_secret ne va jamais dans Authorization');
  const table = url.pathname.split('/').pop(), q = url.searchParams;
  if (table === 'admins') return json(q.get('user_id') === 'eq.' + ADMIN ? [{ user_id: ADMIN }] : []);
  if (table === 'sacs') return json([{ id: 'elya', nom: 'ÉLYA', prix: 22500, variantes: [{ nom: 'Gris' }, { nom: 'Noir', epuise: true }] }]);
  const garde = c => [...q].every(([k, v]) => { if (k === 'select' || k === 'limit') return true; const [, op, x] = v.match(/^(eq|neq|gte|lt|not)\.(.*)$/); const y = c[k];
    return op === 'eq' ? String(y) === x : op === 'neq' ? String(y) !== x : op === 'gte' ? y >= x : op === 'lt' ? y < x : y != null; });
  const l = commandes.filter(garde), m = o.method || 'GET';
  if (m === 'POST') { const c = { numero: 1001 + commandes.length, statut: 'nouvelle', emails: {}, cree_le: new Date().toISOString(), ...JSON.parse(o.body) }; commandes.push(c); return json([c], 201); }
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
test.beforeEach(() => { commandes = []; mails = []; resendOk = true; });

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
