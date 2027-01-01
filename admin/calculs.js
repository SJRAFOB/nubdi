/* NUB DI Admin — calculs sans affichage (testés par _outils/tests/admin.test.mjs) */
const simple = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

/* Lit le message WhatsApp préparé par le site et remplit le carnet. Les prix viennent toujours de la liste des sacs. */
export function lireMessage(texte, sacs, zones) {
  const r = { lignes: [], nom: '', telephone: '', commune: '', adresse: '', paiement: 'livraison', cadeau: '', inconnus: [] };
  const ajouter = (nom, couleur, qte) => {
    const s = sacs.find(x => simple(x.nom) === simple(nom)), v = s && s.variantes.find(x => simple(x.nom) === simple(couleur));
    if (!v) { r.inconnus.push(`${nom} ${couleur}`.trim()); return; }
    r.lignes.push({ sac: s.id, nom: s.nom, couleur: v.nom, qte: Math.min(99, Math.max(1, Number(qte) || 1)), prix: s.prix });
  };
  for (const brute of String(texte || '').split(/\r?\n/)) {
    const l = brute.trim(); let m;
    if ((m = l.match(/^(.+?) — (.+?) × (\d+)\s*:/))) ajouter(m[1], m[2], m[3]);
    else if ((m = l.match(/commander (.+?) — (.+?) à [\d\s]+ ?F CFA/))) ajouter(m[1], m[2], 1);
    else if ((m = l.match(/^Livraison \((.+?)\)\s*:/))) { const z = zones.find(x => simple(x.libelle) === simple(m[1])); if (z) r.commune = z.id; }
    else if ((m = l.match(/^Nom et prénom\s*:\s*(.+)$/))) r.nom = m[1].slice(0, 160);
    else if ((m = l.match(/^Téléphone \/ WhatsApp\s*:\s*(.+)$/))) r.telephone = m[1].slice(0, 30);
    else if ((m = l.match(/^Quartier et repère\s*:\s*(.+)$/))) r.adresse = m[1].slice(0, 500);
    else if ((m = l.match(/^Cadeau\s*:\s*(.+)$/))) r.cadeau = m[1].slice(0, 200);
    else if (/^Paiement\s*:\s*Wave/.test(l)) r.paiement = 'wave';
  }
  return r;
}

/* Chiffres du tableau de bord. Une vente = une commande confirmée ou livrée. Abidjan est à l'heure UTC toute l'année. */
export function resumer(commandes, maintenant = new Date()) {
  const t = maintenant.getTime(), jour = 86400000, mois = Date.UTC(maintenant.getUTCFullYear(), maintenant.getUTCMonth(), 1);
  const ventes = commandes.filter(c => c.statut === 'confirmee' || c.statut === 'livree');
  // « cree_le » est la date de la commande ; la livraison n'est pas comptée, elle ne revient pas à la boutique
  const total = l => ({ nombre: l.length, montant: l.reduce((s, c) => s + c.sous_total, 0) });
  const parSac = new Map();
  ventes.filter(c => new Date(c.cree_le).getTime() >= t - 30 * jour).forEach(c => c.lignes.forEach(x => parSac.set(x.nom, (parSac.get(x.nom) || 0) + x.qte)));
  return {
    aConfirmer: commandes.filter(c => c.statut === 'nouvelle').length, aLivrer: commandes.filter(c => c.statut === 'confirmee').length,
    semaine: total(ventes.filter(c => new Date(c.cree_le).getTime() >= t - 7 * jour)), mois: total(ventes.filter(c => new Date(c.cree_le).getTime() >= mois)),
    meilleurs: [...parSac].map(([nom, qte]) => ({ nom, qte })).sort((a, b) => b.qte - a.qte || a.nom.localeCompare(b.nom)).slice(0, 5)
  };
}

/* Messages WhatsApp prêts à envoyer à une cliente */
export function messagesPrets(c, argent) {
  const n = `n° ${c.numero}`, sacs = c.lignes.map(x => `${x.nom} ${x.couleur}${x.qte > 1 ? ' × ' + x.qte : ''}`).join(', ');
  const paye = c.paiement_statut === 'paye';
  return [
    ['Commande confirmée', `Bonjour, c’est la boutique NUB DI. Votre commande ${n} est confirmée : ${sacs}.\nTotal : ${argent(c.total)}${c.livraison ? ', livraison comprise' : ''}.${paye ? ' Votre paiement est bien reçu.' : ''}\nMerci pour votre confiance !`],
    ['Le livreur arrive', `Bonjour, c’est la boutique NUB DI. Votre commande ${n} est en route.${paye ? '' : ` Montant à prévoir : ${argent(c.total)}.`} Gardez votre téléphone près de vous, le livreur va vous appeler.`],
    ['Demander un avis', `Bonjour, c’est la boutique NUB DI. Votre sac vous plaît ? Quelques mots de votre part nous aideraient beaucoup.\nSi vous êtes d’accord, dites-nous aussi si nous pouvons publier votre avis et votre prénom sur notre site. Merci !`]
  ];
}
