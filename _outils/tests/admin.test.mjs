// Calculs de l'admin.  node --test _outils/tests/admin.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { lireMessage, resumer, messagesPrets } from '../../admin/calculs.js';
import { qr } from '../../admin/qr.js';
const sacs = [{ id: 'petalia', nom: 'PÉTALIA', prix: 22500, variantes: [{ nom: 'Moka' }, { nom: 'Black Flower' }] }, { id: 'aura', nom: 'AURA', prix: 15500, variantes: [{ nom: 'Nuit & Fuchsia' }] }];
const zones = [{ id: 'cocody', libelle: 'Cocody' }, { id: 'port-bouet', libelle: 'Port-Bouët' }];
test('message du panier : tout est rempli, le prix vient de la base', () => {
  const r = lireMessage('Bonjour NUB DI, je souhaite passer cette commande :\n\nPÉTALIA — Moka × 2 : 1 F CFA\r\nAURA — Nuit & Fuchsia × 1 : 15 500 F CFA\nINCONNU — Rose × 1 : 5 F CFA\n\nTotal des sacs : 60 500 F CFA\nLivraison (Port-Bouët) : 2 000 F CFA\nTotal : 62 500 F CFA\nLivraison : 1 500, 2 000 ou 3 000 FCFA selon la commune.\n\nNom et prénom : Awa K.\nTéléphone / WhatsApp : +225 07 00 00 00 00\nQuartier et repère : Près de : la pharmacie\nCadeau : Bonne fête\n\nPaiement : Wave.', sacs, zones);
  assert.deepEqual(r.lignes.map(x => [x.sac, x.couleur, x.qte, x.prix]), [['petalia', 'Moka', 2, 22500], ['aura', 'Nuit & Fuchsia', 1, 15500]]);
  assert.deepEqual([r.nom, r.telephone, r.commune, r.adresse, r.paiement, r.cadeau, r.inconnus], ['Awa K.', '+225 07 00 00 00 00', 'port-bouet', 'Près de : la pharmacie', 'wave', 'Bonne fête', ['INCONNU Rose']]);
});
test('message direct d’un sac, et texte sans rapport', () => {
  assert.equal(lireMessage('Bonjour NUB DI, je souhaite commander PÉTALIA — Black Flower à 22 500 F CFA. Est-il disponible ?', sacs, zones).lignes[0].couleur, 'Black Flower');
  assert.equal(lireMessage('Bonsoir, vous êtes ouverts ?', sacs, zones).lignes.length, 0);
});
test('tableau de bord', () => {
  const c = (statut, cree_le, sous_total, qte = 1, nom = 'AURA') => ({ statut, cree_le, sous_total, lignes: [{ nom, qte }] });
  const r = resumer([c('nouvelle', '2027-02-10T08:00:00Z', 5), c('confirmee', '2027-02-09T08:00:00Z', 100, 2), c('livree', '2027-02-01T00:00:00Z', 50, 3, 'ALMA'), c('livree', '2027-01-20T08:00:00Z', 7), c('annulee', '2027-02-09T08:00:00Z', 1000), c('livree', '2026-06-01T08:00:00Z', 9, 50)], new Date('2027-02-10T10:00:00Z'));
  assert.deepEqual([r.aConfirmer, r.aLivrer, r.semaine, r.mois], [1, 1, { nombre: 1, montant: 100 }, { nombre: 2, montant: 150 }]);
  assert.deepEqual(r.meilleurs, [{ nom: 'ALMA', qte: 3 }, { nom: 'AURA', qte: 3 }]);
});
test('messages prêts : rien à payer si c’est déjà payé', () => {
  const c = { numero: 1001, lignes: [{ nom: 'AURA', couleur: 'Ébène', qte: 1 }], total: 17000, livraison: 1500 }, a = n => n + ' F';
  assert.match(messagesPrets(c, a)[1][1], /17000 F/); assert.doesNotMatch(messagesPrets({ ...c, paiement_statut: 'paye' }, a)[1][1], /prévoir/);
});
test('QR : taille correcte selon la longueur, refus au-delà', () => { assert.equal(qr('NUB DI').length, 21); assert.equal(qr('x'.repeat(62)).length, 33); assert.equal(qr('x'.repeat(63)).length, 37); assert.throws(() => qr('x'.repeat(300))); });
