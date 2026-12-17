# NUB DI — site de la boutique et administration

Nouveau site de la boutique de sacs à main **NUB DI** (Abidjan) : site public installable sur téléphone, et administration installable elle aussi, pour gérer les sacs sans toucher au code.

- **Site public** : `index.html` (collection, filtres prix et couleur, tri), `sac.html?modele=…` (page d’un sac), panier, commande groupée sur WhatsApp.
- **Administration** : `admin/` — ajouter, modifier, masquer ou supprimer un sac ; prix, photos, couleurs, « épuisé ».
- **Données** : une seule source pour les sacs.
  - Une fois Firebase configuré : **Firestore** (rempli depuis l’admin).
  - Avant cela, ou en secours : `assets/data/produits.json`.
- **Photos** : les 238 photos actuelles sont dans le site en WebP. Les nouvelles photos ajoutées depuis l’admin vont sur **Cloudinary** (plan gratuit).

Rien n’est publié tant que les étapes ci-dessous ne sont pas faites. Aucune clé réelle n’est incluse.

---

## Ce qu’il faut faire (une seule fois)

Comptez environ 30 minutes. Tout est gratuit : Firebase plan **Spark**, Cloudinary plan **Free**. Pas de carte bancaire, car on n’utilise pas Firebase Storage.

### Étape 1 — Créer le projet Firebase
1. Aller sur https://console.firebase.google.com et se connecter avec le compte Google de la boutique.
2. **Ajouter un projet** → nom par exemple `nubdi-boutique`. Google Analytics : pas nécessaire.
3. Dans le projet, cliquer sur l’icône **Web `</>`** pour ajouter une application web, nom `NUB DI site`. Ne pas cocher Firebase Hosting à ce stade.
4. Firebase affiche un bloc `firebaseConfig`. Copier `apiKey`, `authDomain`, `projectId` et `appId` dans **`assets/js/config-firebase.js`**.

### Étape 2 — Créer la base Firestore et coller les règles
1. Menu **Créer → Firestore Database → Créer une base de données**.
2. Choisir le **mode production** et une région proche, par exemple `europe-west1`. La région ne peut plus être changée ensuite.
3. Onglet **Règles** : remplacer tout le contenu par celui du fichier **`firestore.rules`**, puis **Publier**.
   - Lecture : tout le monde peut voir les sacs visibles.
   - Écriture : seulement le compte administrateur.

### Étape 3 — Créer le compte administrateur
1. Menu **Créer → Authentication → Commencer**. Activer **Adresse e-mail/Mot de passe**.
2. Onglet **Utilisateurs → Ajouter un utilisateur**. Saisir l’e-mail de la gérante et un mot de passe solide (12 caractères ou plus).
3. Copier l’**UID** de cet utilisateur, la longue suite de lettres et chiffres.
4. Retourner dans **Firestore Database → Données → Commencer une collection** :
   - ID de la collection : `admins`
   - ID du document : l’UID copié
   - champ `role` (texte) = `admin`
5. **Authentication → Paramètres → Domaines autorisés** : ajouter `nub-di.com`, et le domaine d’hébergement s’il est différent.
6. Si la console le propose (**Authentication → Paramètres → Actions de l’utilisateur**), désactiver la création de compte. Ce n’est pas obligatoire, car les règles refusent déjà toute modification à un compte qui n’est pas dans `admins`.

### Étape 4 — Créer le compte Cloudinary (photos)
1. S’inscrire sur https://cloudinary.com (plan Free).
2. Dans le tableau de bord, noter le **Cloud name**.
3. **Settings (roue dentée) → Upload → Upload presets → Add upload preset** :
   - **Signing mode : Unsigned**
   - **Folder** (ou Asset folder) : `nubdi`
   - **Allowed formats** : `jpg, png, webp, heic`
   - **Unique filename** : oui ; **Overwrite** : non
   - Facultatif : **Incoming transformation** `c_limit,w_2000` (les photos énormes sont réduites)
   - Enregistrer, puis copier le **nom du preset**.
4. Dans **`assets/js/config-firebase.js`**, remplir `cloudName` et `uploadPreset`.

> **Pourquoi un preset non signé ?** Un envoi « signé » demande un petit serveur. Sur Firebase, ce serveur (Cloud Functions) n’existe qu’avec le plan payant Blaze.
> Le preset non signé est la solution gratuite. Son nom est visible dans le code de l’admin, donc quelqu’un de mal intentionné pourrait envoyer des images dans le dossier `nubdi` et consommer le quota gratuit.
> **Il ne pourrait pas les afficher sur le site** : le site n’affiche que les photos enregistrées dans Firestore, et seul le compte admin peut écrire dans Firestore.
> Les réglages ci-dessus (dossier imposé, formats limités, pas d’écrasement) limitent ce risque. Si un abus arrive, il suffit de renommer le preset dans Cloudinary et dans `config-firebase.js`.

### Étape 5 — Importer les 15 sacs actuels
1. Mettre le site en ligne (étape 7) ou l’ouvrir en local (voir « Tester sur l’ordinateur »).
2. Ouvrir **`/admin/`**, se connecter avec le compte de l’étape 3.
3. **Outils → Importer les sacs du site actuel**. Les 15 sacs et leurs 62 couleurs sont copiés dans Firestore. Les photos actuelles restent servies par le site.
4. Ouvrir le site : il lit maintenant les sacs dans Firestore. Si Firestore ne répond pas, le site affiche automatiquement `produits.json`.

### Étape 6 — Installer sur le téléphone
Le site et l’admin s’installent **séparément**, chacun avec son icône. L’admin a une icône foncée marquée « ADMIN ».
- **Android (Chrome)** : ouvrir la page → menu ⋮ → **Installer l’application** ou **Ajouter à l’écran d’accueil**.
- **iPhone (Safari)** : ouvrir la page → bouton **Partager** → **Sur l’écran d’accueil**.
L’installation demande un site en **https** (c’est le cas sur Firebase Hosting, Netlify, Cloudflare Pages et la plupart des hébergeurs).

### Étape 7 — Mettre en ligne
**Option A — Firebase Hosting (gratuit, plan Spark)**, avec Node.js installé :
```bash
npm install -g firebase-tools
firebase login
firebase use --add          # choisir le projet nubdi-boutique
firebase deploy             # publie le site ET les règles Firestore
```
Le site sera sur `https://nubdi-boutique.web.app`. Pour utiliser `nub-di.com` : **Hosting → Ajouter un domaine personnalisé**. Cela demande de changer les DNS du domaine, c’est une décision à prendre avec la gérante.

**Option B — Netlify ou Cloudflare Pages** : glisser le dossier. Le fichier `_headers` applique les en-têtes de sécurité.

**Option C — hébergeur Apache/cPanel** : envoyer les fichiers. Le fichier `.htaccess` applique les en-têtes de sécurité.

---

## Utilisation au quotidien (pour la gérante)
- **Changer un prix** : Admin → toucher le sac → Prix → **Enregistrer**. Le site est à jour aussitôt.
- **Couleur épuisée** : ouvrir la couleur → cocher **Épuisé**. Le site affiche « Épuisé » et bloque l’ajout au panier.
- **Cacher un sac sans le supprimer** : décocher **Visible sur le site**.
- **Ajouter un sac** : **+ Ajouter un sac** → nom, prix, puis pour chaque couleur : nom, teinte, famille (pour le filtre), photos (depuis la galerie ou l’appareil photo), description.
- **Ordre de la collection** : flèches ↑ ↓ dans la liste.
- **Étiquette sur la photo** : dans la fiche du sac, choisir « Nouveau », « Populaire » ou « Édition limitée ». Elle s’affiche dans le coin de la photo. Laisser « Aucun » pour ne rien afficher (réglage par défaut).
- **Sauvegarde** : Outils → **Télécharger une sauvegarde**. Ce fichier peut remplacer `assets/data/produits.json`.

Sans Firebase configuré, l’admin propose un **mode démonstration**. Les changements restent sur l’appareil et ne sont pas publiés. Le site affiche alors un bandeau jaune pour le rappeler.

## Réglages courants : `assets/js/config.js`
Numéro WhatsApp, livraison (offre de bienvenue de 5 h, frais 1 500 / 2 000 F CFA), lien et QR code **Wave** (l’option Wave n’apparaît que s’ils sont remplis), réseaux sociaux, familles de couleur.

**Livraison par commune.** Les prix sont comptés depuis la boutique à Adjamé, dans `assets/js/config.js` (`frais` et `zones`, même identifiant) :
- 1 500 F CFA : Adjamé, Plateau, Attécoubé, Abobo, Yopougon, Cocody, Treichville, Marcory
- 2 000 F CFA : Koumassi, Port-Bouët, Bingerville, Anyama, Songon, « Alentours / hors Abidjan »

Classement fait à vol d’oiseau (coordonnées Wikipédia/Wikidata), pas par la route : à faire valider par la boutique. Pour changer une commune de groupe, changer seulement son prix dans `frais`. Le panier affiche le prix de la commune choisie et l’ajoute au message WhatsApp ; la page « Livraison et retours » affiche la liste toute seule.

**Promo « livraison gratuite » (éteinte).** L’ancien site offrait la livraison pendant 5 h après la première visite. Elle est éteinte : aucune mention de livraison gratuite n’apparaît, ni sur le site ni dans les messages WhatsApp. Pour la relancer (par exemple début 2027), dans `assets/js/config.js` mettre `offreBienvenue: true` (et changer `dureeOffreHeures` si besoin), puis changer `VERSION` dans `sw.js` pour que les téléphones prennent la nouvelle version. Le bandeau, le panier et les messages affichent alors l’offre et son compte à rebours.

**Paiement Wave par API (pas encore branché).** Pour l’instant, le paiement se fait à la livraison. Pour un vrai bouton « Payer avec Wave » (API Checkout de Wave, https://docs.wave.com/checkout) il faut :
1. le compte Wave Business de la boutique ;
2. une clé API créée dans l’espace Wave Business. Elle se met uniquement côté serveur, dans une variable secrète de la fonction. Jamais dans `config.js`, jamais dans le code public, jamais dans un message ou un chat ;
3. une petite fonction serveur (par exemple Firebase Cloud Functions, qui demande le forfait payant Blaze) qui crée la session de paiement et renvoie le lien Wave ;
4. un webhook (https://docs.wave.com/webhook) pour que Wave confirme le paiement (événement `checkout.session.completed`), vérifié avec le secret de signature.
L’emplacement est prévu : `paiement.waveApi` dans `config.js` (désactivé) et un commentaire dans `assets/js/panier.js`.

## Pages d’information
`a-propos.html`, `livraison-retours.html`, `contact.html`, `faq.html`, `mentions-legales.html`, `confidentialite.html`. Elles sont reliées depuis le menu et le pied de page. Les informations encore manquantes sont marquées en jaune « [À COMPLÉTER : …] » : chercher ce texte dans les fichiers et le remplacer. Les pages légales sont un texte de base, pas un avis juridique.

## Tester sur l’ordinateur
```bash
cd NUBDI
python3 -m http.server 8000
```
Ouvrir http://localhost:8000. L’admin est sur http://localhost:8000/admin/. `localhost` est accepté par Firebase par défaut.

---

## Sécurité
Ce qui est en place :
- **Règles Firestore strictes** (`firestore.rules`) :
  - lecture publique des seuls sacs visibles
  - écriture réservée aux comptes listés dans `admins`, qu’on ne peut créer que depuis la console
  - contrôle des champs et des tailles
  - tout le reste de la base est fermé
- **Prix toujours recalculés depuis les données** : le panier garde seulement le sac, la couleur et la quantité. Une cliente ne peut pas modifier le prix qui part dans le message WhatsApp. Sur l’ancien site, le prix était lu dans le navigateur.
- **En-têtes de sécurité** (`firebase.json`, `_headers`, `.htaccess`) :
  - CSP qui n’autorise que le site, Facebook (pixel), Firebase et Cloudinary
  - HSTS, anti-iframe, nosniff, Referrer-Policy
  - La CSP autorise les deux petits scripts intégrés aux pages (pixel Facebook, chemin du site) par leur empreinte sha256. **Si on modifie l’un de ces scripts dans `index.html` ou `sac.html`, il faut recalculer l’empreinte**, sinon le navigateur le bloque.
- Aucun texte saisi n’est injecté comme HTML : tout passe par `textContent` et `encodeURIComponent`.
- L’admin n’est pas indexé par Google (`noindex`, `robots.txt`).

Limites à connaître :
- L’**offre de livraison gratuite de 5 h** est comptée dans le navigateur. Une cliente qui efface ses données de navigation repart pour 5 h. C’était déjà le cas sur l’ancien site, et cela ne peut pas être verrouillé sans serveur. C’est un choix commercial à confirmer.
- Le preset Cloudinary non signé : voir l’encadré de l’étape 4.

## Photos
- 238 photos d’origine : **174 Mo** (PNG/JPEG), conservées à part, sans modification.
- Version du site : **19 Mo** en WebP grand format (1 200 px) + **5 Mo** de vignettes (600 px), avec largeur, hauteur et chargement différé.
- Nouvelles photos : envoyées depuis l’admin sur Cloudinary, réduites à 1 600 px avant l’envoi. Cloudinary sert ensuite le bon format et la bonne taille automatiquement.
- `_outils/optimiser_images.py` : pour convertir à la main de nouvelles photos locales en WebP, si besoin.

## Structure
```
index.html, sac.html        pages du site (contenu affiché depuis les données)
manifest.webmanifest, sw.js application installable du site
admin/                      administration (index.html, admin.js, admin.css, manifest, sw.js)
assets/data/produits.json   catalogue de départ (secours et import)
assets/js/config.js         réglages courants
assets/js/config-firebase.js clés Firebase et Cloudinary (à remplir)
assets/js/commun.js         chargement des sacs (Firestore ou produits.json), livraison, menu
assets/js/panier.js         panier et commande WhatsApp
assets/js/catalogue.js      grille, filtres, tri
assets/js/produit.js        page d’un sac, titre et données Google
assets/img/                 photos WebP, vignettes, images de partage, icônes
firestore.rules             règles de sécurité Firestore
firebase.json, _headers, .htaccess  hébergement et en-têtes de sécurité
```

## Questions encore ouvertes
1. **Livraison** : l’ancien site affiche à la fois « livraison gratuite pendant votre offre de bienvenue » et « 5 h puis 1 500 / 2 000 F CFA ». C’est la même règle (un compte à rebours de 5 h par appareil), et le nouveau site la reprend telle quelle. À confirmer : garder ce compte à rebours, ou passer à une règle fixe ?
2. **Wave** : lien de paiement Wave Business et/ou QR code à fournir (`config.js`).
3. **Politique d’échange** et **avis clientes** : emplacements prêts dans `index.html` (sections masquées), textes à fournir.
4. **Hébergement et domaine** : rester chez l’hébergeur actuel, ou passer sur Firebase Hosting ?


## Fiche sac, Nouveautés et avis clientes (16 décembre 2026)

- **Fiche sac** : la photo s'ouvre en plein écran (bouton en bas à droite ou toucher la photo). On touche pour zoomer, on glisse pour passer à la suivante. Les dimensions (déjà dans les données) s'ouvrent d'office.
- **« Ce qu'il peut contenir »** : nouveau champ `contenance` du sac, rempli dans l'admin. **Vide pour tous les sacs** : à remplir par la gérante après vérification (ex. « un téléphone, un portefeuille, des clés »). Tant qu'il est vide, la ligne ne s'affiche pas.
- **Nouveautés** (accueil, sous la vitrine) : les sacs avec l'étiquette « Nouveau » dans l'admin, triés par le champ « Ajouté le » (`ajouteLe`, AAAA-MM-JJ), 6 au plus. Section cachée s'il n'y en a aucun.
- **Avis clientes** : admin, bouton « Avis clientes ». Prénom, commune, texte, sac, photo (Cloudinary) et case d'accord de la cliente, obligatoire. Le site n'affiche que les avis visibles ET avec accord ; la section reste cachée sans avis. Collection Firestore `avis` (règles dans firestore.rules, à republier dans la console). Aucun avis n'est inventé.
- **Mode démo de l'admin** : tant que Firebase n'est pas configuré, un lien « Espace gérante (démo) » apparaît en bas du site et l'admin propose « Voir en démo » (sans mot de passe, changements gardés dans le navigateur). Lien et démo disparaissent dès que `config-firebase.js` est rempli.

### Mise à jour du 17 décembre 2026
- Étiquette « Nouveau » sur 5 modèles : PÉTALIA, SOLÉA, AURA, ÉLYA, HÉRITAGE (carte et fiche). La section Nouveautés les affiche sous la vitrine. Si un jour tous les sacs sont « Nouveau », la section se cache pour ne pas répéter la collection.
- Contenance remplie pour les 15 sacs : téléphone, clés, agenda, petit porte-monnaie, petits crayons, rouge à lèvres.
- Avis clientes : toujours vides, la section reste cachée.
