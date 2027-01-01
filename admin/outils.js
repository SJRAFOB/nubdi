/* NUB DI Admin — écrans de la boutique : tableau de bord, carnet de commandes, réglages, image pour statut, étiquettes QR.
   admin.js garde la connexion, les sacs, les avis et la liste des commandes. */
import { $, el, argent, copie, imgSrc, toast, occupe, messageErreur, demander, informer, vue, onglet, marquer, S, sacs, R, CFG,
  afficherCommandes, chargerListe, afficherListe, actualiserSacs, ecranNouveauMotDePasse } from './admin.js';
import { lireMessage, resumer } from './calculs.js';
import { qr } from './qr.js';

const ZONES = window.NUBDI_CONFIG.livraison.zones, // pas CFG : admin.js n'est pas encore lu à ce moment-là
  JOURS = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'];
const champ = (label, input, aide) => el('div', { class: 'champ' }, el('label', { text: label, for: input.id }), input, aide ? el('p', { class: 'aide', text: aide }) : null);
const nomSac = s => s.nom.charAt(0) + s.nom.slice(1).toLowerCase();
const options = (l, choisi) => l.map(([v, t]) => el('option', { value: v, text: t, selected: v === choisi }));
const retour = (texte, action) => el('button', { type: 'button', class: 'btn-lien', text: '‹ ' + texte, onclick: action });
async function sansPerdre(action) { if (!$('#app').dataset.modifie || await demander('Quitter sans enregistrer ?')) { marquer(false); action(); } }

/* ---------- Réglages : ceux de la base, sinon ceux de config.js ---------- */
function reglagesComplets(r) {
  const B = CFG.boutique || {}, x = r || {};
  return { jours: x.jours || B.jours, ouverture: x.ouverture || B.ouverture, fermeture: x.fermeture || B.fermeture, fermetures: x.fermetures || B.fermetures || [],
    frais: { ...CFG.livraison.frais, ...(x.frais || {}) }, date_livraison: x.date_livraison === true, option_cadeau: x.option_cadeau === true };
}

/* ---------- Accueil : tableau de bord ---------- */
export async function afficherAccueil() {
  occupe('Chargement…');
  let commandes = [], erreur = '';
  await actualiserSacs();
  try { await S.purgerCommandes(); commandes = await S.listerCommandes(); } catch (e) { erreur = messageErreur(e); }
  occupe(); marquer(false); onglet('accueil');
  const r = resumer(commandes), epuisees = sacs.flatMap(s => s.variantes.filter(v => v.epuise).map(v => ({ s, v })));
  const chiffre = (nombre, texte, detail, action) => el(action ? 'button' : 'div', { class: 'chiffre', ...(action ? { type: 'button', onclick: action } : {}) },
    el('strong', { text: nombre }), el('span', { text: texte }), detail ? el('small', { text: detail }) : null);
  const ventes = n => `${n} vente${n > 1 ? 's' : ''}`;
  vue(el('div', { class: 'tete-liste' }, el('h1', { text: 'Ma boutique' }), el('button', { class: 'btn', type: 'button', text: '+ Noter une commande', onclick: () => noterCommande() })),
    erreur ? el('p', { class: 'erreur', role: 'alert', text: erreur }) : null,
    el('p', {}, el('a', { class: 'btn-lien', href: 'guide.html', text: 'Comment ça marche ? Voir le mode d’emploi' })),
    el('div', { class: 'chiffres' },
      chiffre(String(r.aConfirmer), 'à confirmer', '', () => afficherCommandes(null, 'nouvelle')),
      chiffre(String(r.aLivrer), 'à livrer', '', () => afficherCommandes(null, 'confirmee')),
      chiffre(argent(r.semaine.montant), '7 derniers jours', ventes(r.semaine.nombre)),
      chiffre(argent(r.mois.montant), 'ce mois-ci', ventes(r.mois.nombre))),
    el('p', { class: 'aide', text: 'Une vente est une commande confirmée ou livrée. Les frais de livraison ne sont pas comptés.' }),
    el('section', { class: 'bloc' }, el('h2', { text: 'Les plus vendus, sur 30 jours' }),
      r.meilleurs.length ? el('ol', { class: 'meilleurs' }, r.meilleurs.map(x => el('li', {}, el('span', { text: x.nom }), el('strong', { text: String(x.qte) }))))
        : el('p', { class: 'aide', text: 'Notez vos commandes dans le carnet : les sacs les plus vendus s’afficheront ici.' })),
    el('section', { class: 'bloc' }, el('h2', { text: epuisees.length ? `Couleurs épuisées (${epuisees.length})` : 'Couleurs épuisées' }),
      epuisees.length ? el('ul', { class: 'epuisees' }, epuisees.map(({ s, v }) => el('li', {}, el('span', { text: `${s.nom}, ${v.nom}` }),
        el('button', { type: 'button', class: 'btn-lien', text: 'Remettre en vente', 'aria-label': `Remettre en vente ${s.nom} ${v.nom}`, onclick: async () => { if (await changerStock(s, v, false)) afficherAccueil(); } }))))
        : el('p', { class: 'aide', text: 'Toutes les couleurs sont disponibles sur le site.' }),
      el('button', { type: 'button', class: 'btn btn-secondaire', text: 'Changer le stock', onclick: () => afficherListe('', true) })),
    el('section', { class: 'bloc' }, el('h2', { text: 'Faire connaître les sacs' }),
      el('div', { class: 'commande-actions' },
        el('button', { type: 'button', class: 'btn btn-secondaire', text: 'Image pour statut', onclick: () => imageStatut() }),
        el('button', { type: 'button', class: 'btn btn-secondaire', text: 'Étiquettes QR', onclick: () => etiquettes() }))));
}

/* ---------- Stock rapide ---------- */
export async function changerStock(s, v, epuise) {
  try { await S.basculerStock(s.id, v.slug, epuise); v.epuise = epuise; toast(`${s.nom} ${v.nom} : ${epuise ? 'épuisé' : 'disponible'} sur le site.`); return true; }
  catch (e) { toast(messageErreur(e)); return false; }
}
export function pucesStock(s, apres) {
  return el('div', { class: 'stock', role: 'group', 'aria-label': `Couleurs disponibles de ${s.nom}` }, s.variantes.map(v => {
    const p = el('span', { class: 'pastille' }), nom = el('span', { text: v.nom }); p.style.background = v.couleur;
    const b = el('button', { type: 'button', class: 'puce-stock', onclick: async () => { b.disabled = true; await changerStock(s, v, !v.epuise); b.disabled = false; etat(); if (apres) apres(); } }, p, nom);
    const etat = () => { b.setAttribute('aria-pressed', String(!v.epuise)); b.setAttribute('aria-label', `${v.nom} : ${v.epuise ? 'épuisé, toucher pour remettre en vente' : 'disponible, toucher pour marquer épuisé'}`); };
    etat(); return b;
  }));
}

/* ---------- Carnet : noter une commande reçue sur WhatsApp ou en boutique ---------- */
export async function noterCommande() {
  occupe('Un instant…'); if (!sacs.length) await actualiserSacs();
  let reglages; try { reglages = reglagesComplets(await S.lireReglages()); } catch { reglages = reglagesComplets(); }
  occupe(); marquer(false); onglet('commandes');
  const modifier = () => marquer(true), ligneVide = () => ({ sac: sacs[0].id, couleur: sacs[0].variantes[0].nom, qte: 1, prix: sacs[0].prix });
  if (!sacs.length) { await informer('Ajoutez d’abord un sac.'); return; }
  let lignes = [ligneVide()];
  const nom = el('input', { id: 'c-nom', type: 'text', maxlength: 160, autocomplete: 'off', oninput: modifier });
  const tel = el('input', { id: 'c-tel', type: 'tel', inputmode: 'tel', maxlength: 30, autocomplete: 'off', placeholder: '07 00 00 00 00', oninput: modifier });
  const commune = el('select', { id: 'c-commune', onchange: () => { modifier(); frais.value = reglages.frais[commune.value] || 0; total(); } }, options([['', 'Vente en boutique, sans livraison'], ...ZONES.map(z => [z.id, z.libelle])], ''));
  const adresse = el('input', { id: 'c-adresse', type: 'text', maxlength: 500, autocomplete: 'off', oninput: modifier });
  const frais = el('input', { id: 'c-frais', type: 'number', inputmode: 'numeric', min: 0, step: 500, value: '0', oninput: () => { modifier(); total(); } });
  const paiement = el('select', { id: 'c-paiement', onchange: modifier }, options([['livraison', 'À la livraison ou en boutique'], ['wave', 'Wave']], 'livraison'));
  const statut = el('select', { id: 'c-statut', onchange: modifier }, options([['nouvelle', 'À confirmer'], ['confirmee', 'Confirmée, à livrer'], ['livree', 'Livrée ou vendue']], 'nouvelle'));
  const cadeau = el('input', { id: 'c-cadeau', type: 'text', maxlength: 200, autocomplete: 'off', oninput: modifier });
  const note = el('textarea', { id: 'c-note', rows: 2, maxlength: 300, oninput: modifier });
  const zone = el('div'), montant = el('p', { class: 'carnet-total', 'aria-live': 'polite' });
  const nombre = v => Math.max(0, Math.round(Number(v) || 0));
  function total() { const s = lignes.reduce((t, x) => t + x.prix * x.qte, 0); montant.textContent = 'Total : ' + argent(s + nombre(frais.value)); return s; }
  function dessiner() {
    zone.replaceChildren(...lignes.map((x, i) => {
      const s = sacs.find(y => y.id === x.sac), n = i + 1;
      return el('div', { class: 'carnet-ligne' },
        el('select', { 'aria-label': `Sac ${n}`, onchange: e => { const y = sacs.find(z => z.id === e.target.value); Object.assign(x, { sac: y.id, couleur: y.variantes[0].nom, prix: y.prix }); modifier(); dessiner(); } }, options(sacs.map(y => [y.id, y.nom]), x.sac)),
        el('select', { 'aria-label': `Couleur du sac ${n}`, onchange: e => { x.couleur = e.target.value; modifier(); } }, options(s.variantes.map(v => [v.nom, v.nom + (v.epuise ? ' (épuisé)' : '')]), x.couleur)),
        el('label', {}, 'Quantité', el('input', { type: 'number', inputmode: 'numeric', min: 1, max: 99, value: String(x.qte), oninput: e => { x.qte = Math.min(99, Math.max(1, nombre(e.target.value))); modifier(); total(); } })),
        el('label', {}, 'Prix', el('input', { type: 'number', inputmode: 'numeric', min: 0, step: 500, value: String(x.prix), oninput: e => { x.prix = nombre(e.target.value); modifier(); total(); } })),
        lignes.length > 1 ? el('button', { type: 'button', class: 'btn-lien danger', text: 'Retirer ce sac', onclick: () => { lignes.splice(i, 1); modifier(); dessiner(); } }) : null);
    }), el('button', { type: 'button', class: 'btn-lien', text: '+ Ajouter un autre sac', disabled: lignes.length >= 30, onclick: () => { lignes.push(ligneVide()); modifier(); dessiner(); } }));
    total();
  }
  dessiner();
  const colle = el('textarea', { id: 'c-message', rows: 4, placeholder: 'Collez ici le message reçu de la cliente' });
  const remplir = async () => {
    const m = lireMessage(colle.value, sacs, ZONES);
    if (!m.lignes.length && !m.nom && !m.telephone) { await informer('Ce message ne vient pas du site : je n’y trouve ni sac ni coordonnées. Remplissez la commande à la main.'); return; }
    if (m.lignes.length) lignes = m.lignes.map(({ sac, couleur, qte, prix }) => ({ sac, couleur, qte, prix }));
    nom.value = m.nom || nom.value; tel.value = m.telephone || tel.value; adresse.value = m.adresse || adresse.value; cadeau.value = m.cadeau || cadeau.value; paiement.value = m.paiement;
    if (m.commune) { commune.value = m.commune; frais.value = reglages.frais[m.commune] || 0; }
    modifier(); dessiner(); colle.value = '';
    if (m.inconnus.length) await informer('Sac ou couleur introuvable, à ajouter à la main :\n' + m.inconnus.join('\n')); else toast('Commande remplie. Vérifiez, puis enregistrez.');
  };
  async function enregistrer(e) {
    e.preventDefault();
    const pb = [], telephone = tel.value.trim(), z = ZONES.find(x => x.id === commune.value);
    if (telephone && telephone.replace(/\D/g, '').length < 8) pb.push('Le numéro de téléphone est trop court.');
    if (z && !telephone) pb.push('Pour une livraison, notez le téléphone de la cliente.');
    if (pb.length) { await informer(pb.join('\n')); return; }
    const sous_total = total(), livraison = nombre(frais.value);
    occupe('Enregistrement…');
    try {
      const c = await S.ajouterCommande({ statut: statut.value, nom: nom.value.trim() || 'Cliente', telephone: telephone || null, commune: z ? z.libelle : null, adresse: adresse.value.trim() || null,
        lignes: lignes.map(x => ({ sac: x.sac, nom: sacs.find(s => s.id === x.sac).nom, couleur: x.couleur, qte: x.qte, prix: x.prix })), sous_total, livraison, total: sous_total + livraison,
        paiement: paiement.value, note: note.value.trim() || null, cadeau: cadeau.value.trim() || null });
      marquer(false); occupe(); toast(`Commande n° ${c.numero} notée.`); await afficherCommandes(c.id, '');
    } catch (er) { occupe(); toast(messageErreur(er)); }
  }
  vue(el('form', { class: 'editeur', novalidate: true, onsubmit: enregistrer },
    el('div', { class: 'tete-liste' }, retour('Commandes', () => sansPerdre(() => afficherCommandes())), el('h1', { text: 'Noter une commande' })),
    el('details', { class: 'outils carnet-coller' }, el('summary', { text: 'Remplir avec un message WhatsApp' }),
      champ('Message de la cliente', colle, 'Le message préparé par le site est reconnu : sacs, commune, nom, téléphone et adresse. Les prix viennent de votre liste de sacs.'),
      el('button', { type: 'button', class: 'btn btn-secondaire', text: 'Remplir la commande', onclick: remplir })),
    el('section', { class: 'bloc' }, el('h2', { text: 'Sacs' }), zone),
    el('section', { class: 'bloc' }, el('h2', { text: 'Cliente et livraison' }),
      champ('Nom (facultatif)', nom), champ('Téléphone', tel, 'Facultatif pour une vente en boutique.'), champ('Livraison', commune), champ('Quartier et repère', adresse), champ('Frais de livraison (F CFA)', frais)),
    el('section', { class: 'bloc' }, champ('Paiement', paiement), champ('Où en est la commande ?', statut), champ('Cadeau (facultatif)', cadeau, 'Le petit mot à joindre, par exemple.'), champ('Note pour la boutique (facultatif)', note), montant),
    el('div', { class: 'barre-enregistrer' }, el('button', { type: 'submit', class: 'btn', text: 'Enregistrer la commande' }))));
}

/* ---------- Réglages de la boutique ---------- */
export async function afficherReglages() {
  occupe('Chargement des réglages…');
  let r; try { r = reglagesComplets(await S.lireReglages()); } catch (e) { occupe(); toast(messageErreur(e)); return; }
  occupe(); marquer(false); onglet('reglages');
  const modifier = () => marquer(true);
  const ouverture = el('input', { id: 'r-ouverture', type: 'time', value: r.ouverture, required: true, oninput: modifier }), fermeture = el('input', { id: 'r-fermeture', type: 'time', value: r.fermeture, required: true, oninput: modifier });
  const jours = [1, 2, 3, 4, 5, 6, 0].map(j => el('label', { class: 'puce' }, el('input', { type: 'checkbox', value: String(j), checked: r.jours.includes(j), onchange: modifier }), JOURS[j]));
  const nouvelle = el('input', { id: 'r-date', type: 'date' }), dates = el('ul', { class: 'epuisees' });
  let fermetures = [...r.fermetures].sort();
  const joli = d => new Date(d + 'T12:00:00Z').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  const dessinerDates = () => dates.replaceChildren(...(fermetures.length ? fermetures.map(d => el('li', {}, el('span', { text: joli(d) }), el('button', { type: 'button', class: 'btn-lien danger', text: 'Retirer', 'aria-label': 'Retirer ' + joli(d), onclick: () => { fermetures = fermetures.filter(x => x !== d); modifier(); dessinerDates(); } })))
    : [el('li', { class: 'aide', text: 'Aucune fermeture prévue.' })]));
  dessinerDates();
  const frais = ZONES.map(z => [z, el('input', { id: 'r-frais-' + z.id, type: 'number', inputmode: 'numeric', min: 0, max: 100000, step: 500, value: String(r.frais[z.id] || 0), oninput: modifier })]);
  const date = el('input', { type: 'checkbox', checked: r.date_livraison, onchange: modifier }), cadeau = el('input', { type: 'checkbox', checked: r.option_cadeau, onchange: modifier });
  async function enregistrer(e) {
    e.preventDefault();
    const pb = [], j = jours.map(l => l.querySelector('input')).filter(i => i.checked).map(i => Number(i.value)).sort();
    if (!j.length) pb.push('Choisissez au moins un jour d’ouverture.');
    if (!ouverture.value || !fermeture.value || ouverture.value >= fermeture.value) pb.push('L’heure de fermeture doit venir après l’heure d’ouverture.');
    for (const [z, i] of frais) if (i.value === '' || !(Number(i.value) >= 0 && Number(i.value) <= 100000)) pb.push(`Vérifiez le prix de livraison pour ${z.libelle}.`);
    if (pb.length) { await informer(pb.join('\n')); return; }
    occupe('Enregistrement…');
    try {
      await S.enregistrerReglages({ jours: j, ouverture: ouverture.value, fermeture: fermeture.value, fermetures, frais: Object.fromEntries(frais.map(([z, i]) => [z.id, Math.round(Number(i.value))])), date_livraison: date.checked, option_cadeau: cadeau.checked });
      marquer(false); occupe(); toast('Réglages enregistrés. Le site est à jour.');
    } catch (er) { occupe(); toast(messageErreur(er)); }
  }
  vue(el('form', { class: 'editeur', novalidate: true, onsubmit: enregistrer },
    el('div', { class: 'tete-liste' }, el('h1', { text: 'Réglages de la boutique' })),
    el('section', { class: 'bloc' }, el('h2', { text: 'Horaires' }), el('fieldset', { class: 'familles' }, el('legend', { text: 'Jours d’ouverture' }), jours),
      el('div', { class: 'deux' }, champ('Ouverture', ouverture), champ('Fermeture', fermeture))),
    el('section', { class: 'bloc' }, el('h2', { text: 'Jours de fermeture' }), dates,
      el('div', { class: 'deux' }, champ('Ajouter une date', nouvelle), el('button', { type: 'button', class: 'btn btn-secondaire', text: 'Ajouter', onclick: () => {
        if (!nouvelle.value) return; if (!fermetures.includes(nouvelle.value)) fermetures = [...fermetures, nouvelle.value].sort().slice(-60); nouvelle.value = ''; modifier(); dessinerDates(); } }))),
    el('section', { class: 'bloc' }, el('h2', { text: 'Prix de livraison (F CFA)' }), el('div', { class: 'grille-frais' }, frais.map(([z, i]) => champ(z.libelle, i)))),
    el('section', { class: 'bloc' }, el('h2', { text: 'Options du site' }),
      el('label', { class: 'interrupteur' }, date, el('span', { text: 'Afficher la date de livraison estimée' })),
      el('p', { class: 'aide', text: 'Calculée sur 24 à 48 h, en sautant les jours de fermeture. À allumer seulement si la boutique tient ce délai.' }),
      el('label', { class: 'interrupteur' }, cadeau, el('span', { text: 'Proposer « C’est un cadeau » dans le panier' })),
      el('p', { class: 'aide', text: 'La cliente peut écrire un petit mot. À allumer seulement si la boutique prépare les cadeaux.' })),
    S.demo ? null : el('section', { class: 'bloc' }, el('h2', { text: 'Mon compte' }), el('button', { type: 'button', class: 'btn btn-secondaire', text: 'Changer mon mot de passe', onclick: () => sansPerdre(() => ecranNouveauMotDePasse(true)) })),
    el('div', { class: 'barre-enregistrer' }, el('button', { type: 'submit', class: 'btn', text: 'Enregistrer les réglages' }))));
}

/* ---------- Image pour statut WhatsApp ou publication Instagram ---------- */
const charger = src => new Promise((ok, ko) => { const i = new Image(); if (/^https?:/.test(src)) i.crossOrigin = 'anonymous'; i.onload = () => ok(i); i.onerror = () => ko(new Error('Une photo n’a pas pu être chargée.')); i.src = src; });
async function dessinerImage(toile, s, v, carre) {
  const L = 1080, H = carre ? 1080 : 1920, c = toile.getContext('2d'); toile.width = L; toile.height = H;
  const [photo, logo] = await Promise.all([charger(imgSrc(v.images[0].f)), charger(R + 'assets/img/logo-nubdi-monogramme.png')]);
  const fond = c.createLinearGradient(0, 0, 0, H); fond.addColorStop(0, '#fffdf9'); fond.addColorStop(1, '#efe8df'); c.fillStyle = fond; c.fillRect(0, 0, L, H);
  const cy = carre ? 425 : 850, r = carre ? 312 : 440;
  // Le cercle à couronne ND du site
  for (let i = 0; i < 16; i++) {
    const a = i / 16 * Math.PI * 2, d = r + (carre ? 42 : 58); c.save(); c.translate(L / 2 + Math.sin(a) * d, cy - Math.cos(a) * d); c.rotate(a + (i % 2 ? Math.PI / 4 : 0));
    if (i % 2) { c.fillStyle = '#b8955a'; c.fillRect(-5, -5, 10, 10); } else { const h = carre ? 40 : 54, w = h * logo.width / logo.height; c.globalAlpha = .75; c.drawImage(logo, -w / 2, -h / 2, w, h); } c.restore();
  }
  c.fillStyle = '#fffdf9'; c.strokeStyle = '#b8955a'; c.lineWidth = 5; c.beginPath(); c.arc(L / 2, cy, r, 0, Math.PI * 2); c.fill(); c.stroke();
  c.save(); c.beginPath(); c.arc(L / 2, cy, r - 12, 0, Math.PI * 2); c.clip(); c.globalCompositeOperation = 'multiply';
  const t = r * 1.56, k = t / Math.max(photo.width, photo.height); c.drawImage(photo, L / 2 - photo.width * k / 2, cy - photo.height * k / 2, photo.width * k, photo.height * k); c.restore();
  c.textAlign = 'center'; c.fillStyle = '#28231f';
  const ecrire = (texte, y, police, espace = '0px', couleur = '#28231f') => { c.font = police; c.fillStyle = couleur; if ('letterSpacing' in c) c.letterSpacing = espace; c.fillText(texte, L / 2, y, L - 100); };
  if (!carre) { ecrire('NUB DI', 190, '84px Georgia, serif', '22px'); ecrire('Osez vous démarquer.', 250, 'italic 36px Georgia, serif', '0px', '#925f52'); }
  const y = carre ? 905 : 1470;
  ecrire(s.nom, y, `${carre ? 64 : 92}px Georgia, serif`, '8px'); ecrire(v.nom, y + (carre ? 42 : 62), `${carre ? 32 : 42}px Arial, sans-serif`, '0px', '#62564d');
  if (carre) ecrire(argent(s.prix) + '   |   WhatsApp 07 19 93 06 61', y + 110, 'bold 34px Arial, sans-serif');
  else { ecrire(argent(s.prix), y + 155, 'bold 62px Arial, sans-serif'); ecrire('Forum d’Adjamé, Abidjan', y + 270, '36px Arial, sans-serif', '0px', '#62564d'); ecrire('WhatsApp 07 19 93 06 61', y + 325, 'bold 38px Arial, sans-serif'); }
}
export async function imageStatut(depart) {
  if (!sacs.length) await actualiserSacs();
  onglet('accueil'); let s = depart || sacs[0]; if (!s) { toast('Ajoutez d’abord un sac.'); return; }
  const toile = el('canvas', { class: 'apercu-statut', role: 'img' }), couleur = el('select', { id: 'i-couleur', onchange: () => faire() });
  const sac = el('select', { id: 'i-sac', onchange: () => { s = sacs.find(x => x.id === sac.value); couleurs(); faire(); } }, options(sacs.map(x => [x.id, x.nom]), s.id));
  const format = el('select', { id: 'i-format', onchange: () => faire() }, options([['statut', 'Statut ou story (vertical)'], ['carre', 'Publication (carrée)']], 'statut'));
  const couleurs = () => couleur.replaceChildren(...options(s.variantes.filter(v => v.images.length).map(v => [v.slug, v.nom])));
  let pret = false, tour = 0;
  async function faire() {
    const v = s.variantes.find(x => x.slug === couleur.value), n = ++tour; pret = false; if (!v) return;
    const essai = document.createElement('canvas');
    try { await dessinerImage(essai, s, v, format.value === 'carre'); if (n !== tour) return; toile.width = essai.width; toile.height = essai.height; toile.getContext('2d').drawImage(essai, 0, 0); toile.setAttribute('aria-label', `${s.nom} ${v.nom}, ${argent(s.prix)}`); pret = true; }
    catch (e) { if (n === tour) toast(messageErreur(e)); }
  }
  const fichier = () => new Promise(ok => toile.toBlob(b => ok(new File([b], `nubdi-${s.id}-${couleur.value}.jpg`, { type: 'image/jpeg' })), 'image/jpeg', .92));
  const telecharger = f => { const u = URL.createObjectURL(f), a = el('a', { href: u, download: f.name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 5000); };
  couleurs();
  vue(el('div', { class: 'tete-liste' }, retour('Ma boutique', afficherAccueil), el('h1', { text: 'Image pour statut' })),
    el('section', { class: 'bloc' }, champ('Sac', sac), champ('Couleur', couleur), champ('Format', format)), toile,
    el('div', { class: 'commande-actions' },
      navigator.canShare ? el('button', { type: 'button', class: 'btn', text: 'Partager', onclick: async () => { if (!pret) return; const f = await fichier(); if (navigator.canShare({ files: [f] })) { try { await navigator.share({ files: [f] }); } catch (e) { if (e.name !== 'AbortError') telecharger(f); } } else telecharger(f); } }) : null,
      el('button', { type: 'button', class: 'btn btn-secondaire', text: 'Télécharger l’image', onclick: async () => { if (pret) telecharger(await fichier()); } })));
  await faire();
}

/* ---------- Étiquettes QR à imprimer ---------- */
function dessinQr(texte) {
  const m = qr(texte), n = m.length + 8, ns = 'http://www.w3.org/2000/svg', svg = document.createElementNS(ns, 'svg'), p = document.createElementNS(ns, 'path');
  svg.setAttribute('viewBox', `0 0 ${n} ${n}`); svg.setAttribute('shape-rendering', 'crispEdges'); svg.setAttribute('aria-hidden', 'true');
  p.setAttribute('d', m.flatMap((l, y) => l.map((noir, x) => noir ? `M${x + 4} ${y + 4}h1v1h-1z` : '')).join('')); p.setAttribute('fill', '#000'); svg.append(p); return svg;
}
export async function etiquettes() {
  if (!sacs.length) await actualiserSacs();
  onglet('accueil'); const choisis = new Set(sacs.filter(s => s.visible !== false).map(s => s.id)), planche = el('div', { class: 'etiquettes' });
  const dessiner = () => planche.replaceChildren(...sacs.filter(s => choisis.has(s.id)).map(s => el('figure', { class: 'etiquette' },
    dessinQr(new URL(`${R}sac.html?modele=${encodeURIComponent(s.id)}`, location.href).href), el('figcaption', {}, el('strong', { text: s.nom }), el('span', { text: argent(s.prix) }), el('small', { text: 'Scannez pour voir les couleurs' })))));
  dessiner();
  vue(el('div', { class: 'tete-liste' }, retour('Ma boutique', afficherAccueil), el('h1', { text: 'Étiquettes QR' })),
    /(^|\.)nub-di\.com$/.test(location.hostname) ? null : el('p', { class: 'note-demo', text: 'Ces codes ouvrent l’adresse actuelle du site. Attendez le passage à nub-di.com pour imprimer toute la boutique, sinon il faudra refaire les étiquettes.' }),
    el('fieldset', { class: 'familles bloc' }, el('legend', { text: 'Sacs à imprimer' }), sacs.map(s => el('label', { class: 'puce' }, el('input', { type: 'checkbox', checked: choisis.has(s.id), onchange: e => { if (e.target.checked) choisis.add(s.id); else choisis.delete(s.id); dessiner(); } }), nomSac(s)))),
    el('button', { type: 'button', class: 'btn', text: 'Imprimer', onclick: () => window.print() }), planche);
}
