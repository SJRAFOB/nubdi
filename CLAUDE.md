# CLAUDE.md — contexte du projet NUBDI (pour une session Claude Code)

## État actuel (31 décembre 2026) — à lire en premier
- Le site est en ligne sur **GitHub Pages** : https://sjrafob.github.io/nubdi (dépôt `SJRAFOB/nubdi`, branche principale). Chaque push met le site à jour.
- **Firebase et Cloudinary ne sont pas encore configurés** : `config-firebase.js` est vide, l'admin tourne en mode démo, le site lit `assets/data/produits.json`.
- **Livraison** : prix par commune depuis Adjamé (1 500 / 2 000 F CFA, voir `frais` et `zones` dans `config.js`). L'offre de 5 h gratuite est **éteinte** (`offreBienvenue: false`). Les lignes plus bas qui parlent du compte à rebours de 5 h décrivent l'ancienne règle.
- Bouton EN/FR en place (17 déc.). Étiquette « Nouveau » sur 5 sacs, contenance remplie pour les 15 sacs, avis clientes vides (section cachée).
- Reste à faire : Firebase (Firestore + Auth + compte admin), Cloudinary, domaine nub-di.com (DNS), vrais avis avec accord des clientes, fiche Google et bios des réseaux, lien/QR Wave.
- Après toute modification d'un fichier mis en cache, changer `VERSION` dans `sw.js` (et `admin/sw.js` pour l'admin), sinon les téléphones gardent l'ancienne version.
- Avant de proposer un changement, lire le fichier concerné ; faire des commits petits et en français.

## Le projet
- Site de la boutique de sacs à main **NUB DI**, tenue par la cousine du développeur (SJRAFOB), à Abidjan (Côte d’Ivoire).
- Prix en **F CFA**. Commandes par **WhatsApp** au 2250719930661.
- Ancien site : https://nub-di.com, une seule page générée par une IA. **Ne pas le modifier.**
- Ce dossier est la **nouvelle version** : site statique + PWA, et une administration PWA.
- Le développeur (SJRAFOB) est (niveau intermédiaire, Flutter et web). Il préfère des explications en français, numérotées, avec du code complet.

## Choix techniques (validés par le développeur)
- **Site public statique**, HTML/CSS/JS sans framework ni étape de build. Mobile d’abord, accessible, SEO :
  - un h1 par page, title et description
  - Open Graph
  - JSON-LD ProductGroup / BreadcrumbList / ItemList
  - images en lazy loading avec width, height et alt
- **PWA du site** : `manifest.webmanifest`, `sw.js` à la racine.
- **Admin** : `admin/`, PWA séparée (son propre manifest, son sw.js avec scope `admin/`, icône « ADMIN »). Mobile d’abord.
- **Firebase plan Spark (gratuit)** :
  - **Firestore** : collection `sacs`, un document par sac (id = identifiant du sac, ex. `solea`)
  - **Authentication** : e-mail / mot de passe
  - Est admin : un compte dont l’UID a un document `admins/{uid}`, créé à la main dans la console
  - **Pas de Firebase Storage** : il exige le plan Blaze avec carte bancaire
- **Photos** :
  - les 238 photos existantes sont servies par le site en WebP (`assets/img/sacs/` + `mini/`)
  - les nouvelles photos vont sur **Cloudinary**, en upload non signé depuis l’admin (preset limité au dossier `nubdi`)
  - les URL Cloudinary sont stockées telles quelles dans le champ `f` des images
- **SDK Firebase** chargé depuis le CDN gstatic, version 13.5.1, par `import()` dynamique, seulement si `config-firebase.js` est rempli.
- **Source des sacs** (`assets/js/commun.js`, `N.chargerCatalogue`), dans cet ordre :
  1. Firestore si configuré
  2. sinon le catalogue de démo de l’admin (localStorage `nubdi-demo-catalogue`)
  3. sinon `assets/data/produits.json`, qui sert aussi de secours
- **Paiement** :
  - à la livraison
  - Wave par lien et/ou QR code, à remplir dans `config.js` (`paiement.wave`), affiché seulement s’il est rempli
  - aucune API de paiement
- **Réseaux** (dans `config.js`) :
  - Instagram https://www.instagram.com/nubdi2026/
  - Facebook https://www.facebook.com/61594849844984
  - pas de TikTok
- **Pixel Facebook conservé** : ID 1131599356056458, événements PageView, ViewContent, AddToCart, InitiateCheckout. Pas de Purchase : la vente se conclut sur WhatsApp.

## Structure des données (un sac)
```
{ id, nom (MAJUSCULES), accroche, prix (nombre), visible (bool), ordre (nombre),
  variantes: [{ nom, slug, couleur (#hex), familles: [..], epuise (bool), description, inclus,
                details: [{ titre, lignes: [..] }],
                images: [{ f (nom de fichier local sans extension OU URL), alt, w, h, mw, mh }] }] }
```
- Dans Firestore, le champ `id` n’est pas stocké : c’est l’ID du document.
- Les familles de couleur possibles sont dans `config.js` (`familles`).

## Règles importantes du code
- **Les prix viennent toujours des données.** Le panier (localStorage `nub-di-panier-v2`) ne garde que `{sac, couleur, qte}`. L’ancien panier `nub-di-cart-v1` est migré.
- Pas d’`innerHTML` avec des données : construire les éléments avec `textContent`.
- **Livraison** : même logique que l’ancien `delivery.js` :
  - 5 h d’offre gratuite à partir de la 1re visite sur l’appareil (clé `nub-di-first-visit-v1`)
  - ensuite 1 500 F CFA à Abidjan et 2 000 F CFA aux alentours
  - c’est compté côté navigateur, donc contournable (choix commercial, ne peut pas être verrouillé sans serveur)
- **CSP** (`firebase.json`, `_headers`, `.htaccess`) : les scripts intégrés (pixel, `NUBDI_RACINE`) sont autorisés par empreinte sha256. **Recalculer les empreintes si on modifie ces scripts.**
- `index.html` et `sac.html` sont maintenus à la main. Le contenu des sacs est affiché en JS depuis les données.
- `firestore.rules` : lecture publique des sacs visibles, écriture admin seulement, validation des champs. Toute nouvelle propriété d’un sac doit être ajoutée à `hasOnly([...])`.

## Ce qui reste à faire par le développeur
1. Créer le projet Firebase (Spark), Firestore et Authentication, puis le compte admin et le document `admins/{uid}` : README, étapes 1 à 3.
2. Créer le compte Cloudinary et l’upload preset non signé : README, étape 4.
3. Remplir `assets/js/config-firebase.js`. **Ne jamais committer de vraies clés dans un dépôt public.** Les clés web Firebase ne sont pas secrètes, mais rester prudent.
4. Déployer (Firebase Hosting, ou hébergeur actuel en https), puis importer les 15 sacs depuis l’admin (Outils → Importer).
5. Décider du domaine nub-di.com (DNS) avec la cousine.

## Questions ouvertes
- **Livraison** : l’ancien site dit à la fois « offre de bienvenue » et « 5 h puis 1 500 / 2 000 F CFA ». C’est la même règle, reprise telle quelle. Garder le compte à rebours ou passer à une règle fixe ?
- Lien ou QR code Wave Business.
- Textes de la politique d’échange et avis clientes (sections masquées dans `index.html`, marquées EMPLACEMENT).

## Tester
- `python3 -m http.server 8000` dans le dossier, puis http://localhost:8000 et http://localhost:8000/admin/.
- Sans Firebase configuré, l’admin propose un mode démonstration (localStorage).

## Convention du développeur SJRAFOB (tous ses projets)
- Signature développeur discrète en pied de page : « Site réalisé par SJRAFOB », lien vers https://sjrafob.github.io (nouvel onglet, `rel="noopener"`).
- `<meta name="author" content="SJRAFOB">` dans les pages et un fichier `humans.txt` à la racine.
- Ne jamais écrire son vrai nom dans le code ou le site.

## Charte graphique (reprise du site d'origine)
Les couleurs, polices et boutons reprennent à l'identique l'ancien nub-di.com : fond blanc, texte #26221f, bouton Commander #28231f (carré, sans arrondi), bandeau livraison #f7f4ef, bloc marque #f8f5f0, séparateurs #e9e4de, Georgia pour les titres et Arial pour le texte. Les variables sont en tête de assets/css/style.css. Ne pas changer cette charte sans l'accord de la propriétaire.

Version plus vivante (déc. 2026), dans la même famille de couleurs : crème #f8f5f0, lin #efe8df, sable #e4d9cb, bandeau sombre cacao #28231f (section livraison). Accueil : vitrine qui fait défiler 6 sacs (catalogue.js), cartes avec 2e photo au survol, étiquette, ajout rapide au panier sans ouvrir le tiroir, apparition au défilement. Tout est en CSS et JS sans bibliothèque, et tout mouvement est coupé si le téléphone demande « réduire les animations ».

Champ `badge` d'un sac : '' (aucun), 'Nouveau', 'Populaire' ou 'Édition limitée'. Il est choisi par la propriétaire dans l'admin (« Étiquette sur la photo ») et vide par défaut. Ne jamais en remplir un sans son accord. Les règles Firestore n'acceptent que ces valeurs.

Logo : monogramme « ND » fourni par la boutique, détouré et teinté en cacao #28231f (assets/img/logo-nubdi-monogramme.png et logo-nubdi-complet.png en grande taille). En-tête : logo-entete.png (clair pour l'admin : logo-entete-clair.png). Icônes : crème avec ND cacao pour le site, cacao avec ND crème pour l'admin (assets/img/icones/, favicon-32/48.png, favicon.ico, apple-touch-icon.png).

## Ajouts du 16 décembre 2026
- Livraison : prix par commune depuis Adjamé (1 500 proches / 2 000 éloignées et hors Abidjan), classement à vol d’oiseau à valider par la boutique. Le bandeau dit « 1 500 FCFA ou 2 000 FCFA selon la commune », calculé depuis `frais`.
- Cartes en relief : classe `relief` posée par `N.relief` (commun.js) sauf si prefers-reduced-motion. Variables `--tx/--ty` (souris ou doigt), `--gx/--gy` sur :root (inclinaison du téléphone, Android seulement, sans demande d’autorisation). Photos en `mix-blend-mode: multiply` sur fond de studio crème ; la 2e vue masque la 1re via la classe `vue2`.
- Six pages d’information générées par un script (même tête que index.html, mêmes scripts sauf catalogue.js, donc mêmes hachages CSP). Emplacements `.a-completer` à remplir. Fondatrice : ne pas la nommer sur le site (ni photo ni nom) tant qu’elle n’a pas donné son accord ; éditeur affiché : NUB DI. Boutique : Forum d’Adjamé, à côté de la banque au pied du forum, lundi au samedi 9 h à 16 h 30. Livraison 24 à 48 h max. Échange si défaut signalé dans les 2 jours ; sans défaut et payé : ni repris ni remboursé.
- Paiement Wave par API : seulement l’emplacement `paiement.waveApi` (désactivé). Aucune clé dans le code public.

## Ajout du 17 décembre 2026 : bouton EN / FR
- Bouton « EN » à côté du panier (classe `.langue-bouton`, attribut `data-langue`). Français par défaut ; le choix est gardé dans localStorage `nubdi-langue`.
- `assets/js/langue.js` (chargé dans le head, sans defer) gère le bouton et charge `assets/js/langue-en.js` seulement en anglais.
- `langue-en.js` est généré : modifier `_outils/langue/textes-en.json` ou `_outils/langue/moteur.js`, puis lancer `python3 _outils/langue/faire-en.py` (il liste les textes de sacs sans traduction).
- Un sac ajouté dans l'admin reste en français tant que ses textes ne sont pas ajoutés à `textes-en.json`.
- Les messages WhatsApp envoyés à la boutique et l'admin restent en français.
- Dans panier.js, ne jamais tester le texte affiché (il peut être traduit) : utiliser `dialog.dataset.vue`.
