/* NUB DI — réglages du site. C'est le SEUL fichier à modifier pour les réglages courants. */
window.NUBDI_CONFIG = {
  // Adresse du site en ligne (sert aux liens de partage et au référencement)
  site: 'https://nub-di.com/',

  // Numéro WhatsApp qui reçoit les commandes (format international, sans + ni espaces)
  whatsapp: '2250719930661',

  // Livraison (même logique que le site actuel : offre de bienvenue de 5 h par visiteur)
  livraison: {
    // Promo « livraison gratuite » (compte à rebours de 5 h par visiteur) : ÉTEINTE. Mettre true pour la relancer (voir README).
    offreBienvenue: false,       // false = aucune mention de livraison gratuite, frais toujours appliqués
    dureeOffreHeures: 5,         // durée de l'offre, comptée depuis la 1re visite sur cet appareil
    // Prix par commune, comptés depuis la boutique à Adjamé (distance à vol d'oiseau, à vérifier avec la boutique).
    // 1 500 F CFA = communes proches, 2 000 F CFA = communes éloignées, 3 000 F CFA = Grand-Bassam (l’id « alentours » est gardé pour les paniers déjà enregistrés). Même id dans frais et zones.
    frais: { // en F CFA, après l'offre
      adjame: 1500, plateau: 1500, attecoube: 1500, abobo: 1500, yopougon: 1500, cocody: 1500, treichville: 1500, marcory: 1500,
      koumassi: 2000, 'port-bouet': 2000, bingerville: 2000, anyama: 2000, songon: 2000, alentours: 3000
    },
    zones: [ // ordre d'affichage dans le panier
      { id: 'adjame', libelle: 'Adjamé' },
      { id: 'plateau', libelle: 'Plateau' },
      { id: 'attecoube', libelle: 'Attécoubé' },
      { id: 'abobo', libelle: 'Abobo' },
      { id: 'yopougon', libelle: 'Yopougon' },
      { id: 'cocody', libelle: 'Cocody' },
      { id: 'treichville', libelle: 'Treichville' },
      { id: 'marcory', libelle: 'Marcory' },
      { id: 'koumassi', libelle: 'Koumassi' },
      { id: 'port-bouet', libelle: 'Port-Bouët' },
      { id: 'bingerville', libelle: 'Bingerville' },
      { id: 'anyama', libelle: 'Anyama' },
      { id: 'songon', libelle: 'Songon' },
      { id: 'alentours', libelle: 'Grand-Bassam' }
    ]
  },

  // Boutique : sert à l'indication « Ouvert / fermé » et au lien d'itinéraire. Heures d'Abidjan.
  // Si les horaires changent, corriger aussi le texte « Du lundi au samedi… » dans les pages.
  boutique: {
    jours: [1, 2, 3, 4, 5, 6],   // 0 = dimanche, 1 = lundi … 6 = samedi
    ouverture: '09:00', fermeture: '16:30',
    fermetures: [],              // jours de fermeture exceptionnelle, ex. ['2027-01-01', '2027-05-01']
    itineraire: 'https://www.google.com/maps/dir/?api=1&destination=Forum+d%E2%80%99Adjam%C3%A9%2C+Abidjan' // à remplacer par le lien « Partager » de la fiche Google
  },

  // Paiement. Wave : coller ici le lien de paiement Wave Business et/ou le chemin d'une image QR code.
  // Tant que ces deux champs sont vides, l'option Wave n'apparaît pas (seul le paiement à la livraison est proposé).
  paiement: {
    wave: { lien: '', qrCode: '' }, // ex. lien: 'https://pay.wave.com/m/XXXX', qrCode: 'assets/img/wave-qr.png'
    // EMPLACEMENT FUTUR « Payer avec Wave » par l'API Wave (désactivé). Ne JAMAIS mettre la clé API Wave ici :
    // ce fichier est public. La clé reste sur un serveur (fonction). Voir README, section « Paiement Wave par API ».
    waveApi: { actif: false, urlFonction: '' }
  },

  // Réseaux sociaux : laisser vide pour masquer le lien
  reseaux: {
    facebook: 'https://www.facebook.com/61594849844984', // page Facebook de la boutique (confirmée)
    instagram: 'https://www.instagram.com/nubdi2026/', // compte Instagram de la boutique (confirmé)
    tiktok: ''     // pas de compte TikTok connu pour l'instant
  },

  // Familles de couleur proposées dans le filtre « Couleur » (et dans l'admin), dans cet ordre
  familles: ['Noir', 'Blanc & crème', 'Gris', 'Marron & beige', 'Rouge & bordeaux', 'Rose & violet', 'Orange', 'Jaune', 'Vert', 'Bleu'],
  // Teinte de la pastille de chaque famille (accueil et filtre)
  teintes: { 'Noir': '#1c1a19', 'Blanc & crème': '#f3ead9', 'Gris': '#8d8f91', 'Marron & beige': '#96683f', 'Rouge & bordeaux': '#8a1f2f',
    'Rose & violet': '#b05a9c', 'Orange': '#ed721b', 'Jaune': '#f5cc13', 'Vert': '#6f9a35', 'Bleu': '#2a5fae' },

  // Couleurs épuisées. Le plus simple : cocher « Épuisé » dans l'admin.
  // Sans admin, on peut aussi écrire ici { 'id-du-sac': ['Nom exact de la couleur'] } — ex. { kaya: ['Vanille'] }
  epuises: {}
};
