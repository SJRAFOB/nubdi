# CLAUDE.md — contexte du projet NUBDI (pour une session Claude Code)

## État actuel (31 décembre 2026) — à lire en premier
- Le site est en ligne sur **GitHub Pages** : https://sjrafob.github.io/nubdi (dépôt `SJRAFOB/nubdi`, branche principale). Chaque push met le site à jour.
- **Choix du 31 déc. 2026 : Supabase à la place de Firebase, et Cloudflare Pages comme hébergeur** (demande du développeur). Le passage a été fusionné sur la branche principale le 31 déc. 2026. Le site sur GitHub Pages tourne en mode démo / produits.json tant que `config-supabase.js` est vide.
- **Supabase est configuré (1er janv. 2027)** : tables, règles RLS, bucket `photos`, 15 sacs et fonction `commandes` en place, inscrits dans `assets/js/config-supabase.js`. Le site lit les sacs dans la base ; `produits.json` sert de secours. La fonction déployée importe `index.ts` depuis GitHub, figé sur un commit : après un changement, la redéployer avec le nouveau commit. Commandes, e-mails et Wave restent éteints (secrets à créer).
- **Lancement (31 déc. 2026)** : la boutique veut utiliser cette version en 2027. Ordre validé : corrections, mise en ligne, design, widgets. Voir `docs/superpowers/specs/2026-12-31-lancement-design.md` et le guide `docs/MISE-EN-LIGNE.md`.
- **Adresses sans `.html`** : Cloudflare renvoie `/faq.html` vers `/faq`. Les liens internes gardent `.html`, les adresses publiques (canonical, Open Graph, sitemap, JSON-LD) ne l'ont pas. Un nouveau dossier interne doit être ajouté à `_redirects`.
- **Commande** : la commune est obligatoire et aucune n'est choisie d'office. Le panier n'est vidé que sur « J’ai envoyé le message ».
- **Accueil par couleur et cartes (31 déc. 2026, choix de SJRAFOB)** : le cercle à couronne ND qui tourne est à garder. Les pastilles sous le cercle utilisent le même filtre que la collection (`etat.couleurs`, catalogue.js) ; leurs teintes sont dans `config.js` (`teintes`). Cartes : coins arrondis, un filet doré, bouton rond « + », pas de bouton WhatsApp (il reste sur la fiche du sac).
- **Widgets (`assets/js/widgets.js`)** : « Ouvert / fermé » et itinéraire (horaires, jours de fermeture et lien dans `config.js`, bloc `boutique`), calculateur de livraison sur la page d'un sac (commune gardée dans `nubdi-commune`, partagée avec le panier), WhatsApp flottant (dans la barre du bas sur la page d'un sac au téléphone), favoris (`nubdi-favoris`, cœur dans `N.carte`, filtre `?favoris=1` dans catalogue.js), « Vus récemment » (`nubdi-vus`) et partage WhatsApp. Ces listes restent sur l'appareil : toute nouvelle donnée gardée doit être dite dans confidentialite.html.
- **Commandes et e-mails (31 déc. 2026)** : `supabase/functions/commandes/index.ts` enregistre la commande et envoie les e-mails (Resend) ; éteint tant que `commandes: false` dans `config-supabase.js` (README, étape 7). Prix toujours relus dans la base, aucun texte libre dans l'e-mail à la cliente, secrets seulement dans Supabase. Tests : `node --test _outils/tests/commandes.test.mjs`. L'admin a le même en-tête et le même pied que le site, avec les onglets Accueil, Commandes, Sacs, Avis, Réglages.
- **Outils de la boutique (1er janv. 2027)** : `admin/outils.js` (écrans), `admin/calculs.js` (lecture d'un message WhatsApp, chiffres, messages prêts) et `admin/qr.js` (QR sans bibliothèque). Commandes notées à la main : `origine = 'boutique'`, écrites directement par l'admin (RLS), sans e-mail ; celles du site passent toujours par la fonction. Effacées après 12 mois à l'ouverture de l'Accueil. Table `reglages` (une ligne) : horaires, fermetures, prix de livraison, options « date de livraison » et « cadeau » (**éteintes tant que la propriétaire n'a pas dit oui**) ; elle remplace les valeurs de `config.js`, qui restent le secours. Tests : `node --test _outils/tests/admin.test.mjs`.
- **Mode d'emploi** pour la gérante : `admin/guide.html` (images dans `admin/guide-images/`, prises en mode démo). Le mettre à jour quand un écran change. Branchement du domaine : `docs/BRANCHER-NUB-DI.md`.
- **Outils du site** : `assets/js/outils.js` (taille à l'échelle lue dans `details`, comparateur, favoris à envoyer, « Prévenez-moi »).
- **En-tête et fond (1er janv. 2027, demande de SJRAFOB)** : en-tête cacao sur une ligne : logo à gauche, menu au milieu, langue et panier à droite sur ordinateur ; même fond crème à monogrammes sur toutes les pages (`assets/img/fond-nd.svg`, bloc en fin de `style.css`). Nouveau par rapport à la charte d'origine : à montrer à la propriétaire.
- **Livraison** : prix par commune depuis Adjamé (1 500 / 2 000 F CFA, 3 000 à Grand-Bassam, voir `frais` et `zones` dans `config.js`). L'offre de 5 h gratuite est **éteinte** (`offreBienvenue: false`). Les lignes plus bas qui parlent du compte à rebours de 5 h décrivent l'ancienne règle.
- Bouton EN/FR en place (17 déc.). Étiquette « Nouveau » sur 5 sacs, contenance remplie pour les 15 sacs, avis clientes vides (section cachée).
- Compte admin créé et inscriptions fermées (1er janv. 2027). Cloudflare Pages est relié au dépôt (https://nubdi.pages.dev) : chaque push sur `main` met à jour GitHub Pages et Cloudflare. Reste à faire : domaine nub-di.com (DNS), vrais avis avec accord des clientes, fiche Google et bios des réseaux, lien/QR Wave.
- Avant chaque mise en ligne qui touche un fichier du site : `python _outils/version.py`. Il change `VERSION` dans `sw.js` et le `?v=` des JS et CSS dans toutes les pages ; sans lui, un navigateur peut mélanger anciens et nouveaux fichiers (« La collection n'a pas pu être chargée »). Pour l'admin, changer `VERSION` dans `admin/sw.js`.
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
- **Hébergement : Cloudflare Pages**, relié au dépôt GitHub, sans framework ni commande de build (dossier publié tel quel). `_headers` donne les en-têtes de sécurité. GitHub Pages reste possible mais n'applique pas `_headers`.
- **Supabase plan Free (gratuit)**, à la place de Firebase (plus de `firebase.json` ni de `firestore.rules`) :
  - **Base Postgres** : tables `sacs` (une ligne par sac, `id` = identifiant du sac, ex. `solea`), `avis` et `admins`. Schéma, contraintes et RLS dans `supabase/schema.sql` (à coller dans le SQL Editor).
  - Colonnes de `sacs` : `id, nom, accroche, prix, visible, ordre, badge, contenance, ajoute_le, variantes (jsonb)`. Dans le JS le champ s'appelle `ajouteLe` : lecture avec l'alias PostgREST `ajouteLe:ajoute_le`, écriture par `donneesSac()` dans admin.js. Les `null` renvoyés par la base sont retirés (`sansVides`).
  - **Auth** : e-mail / mot de passe, création de compte désactivée dans le tableau de bord.
  - Est admin : un compte qui a une ligne dans `public.admins` (ajoutée à la main par SQL). Fonction `public.est_admin()` (security definer) utilisée par la RLS et par l'admin (`rpc('est_admin')`).
  - Config : `assets/js/config-supabase.js` (`url`, `cle` = clé publishable ou anon, `bucketPhotos`). Jamais la clé secret / service_role.
  - Un projet gratuit se met en pause après 7 jours sans activité : le site retombe alors sur `produits.json`.
- **Photos** :
  - les 238 photos existantes sont servies par le site en WebP (`assets/img/sacs/` + `mini/`)
  - les nouvelles photos vont dans **Supabase Storage**, bucket public `photos` (écriture admin seulement), en deux tailles : `…/nom.jpg` (1 600 px) et `…/nom-mini.jpg` (600 px). `N.img` (commun.js) et `imgSrc` (admin.js) prennent la version `-mini` pour les vignettes.
  - les URL publiques sont stockées telles quelles dans le champ `f` des images. Les anciennes URL Cloudinary restent lues si jamais il y en a.
- **Site public** : lit Supabase par simple `fetch` sur l'API REST (`/rest/v1/sacs?visible=eq.true`, en-tête `apikey`), sans bibliothèque, pour rester léger sur mobile.
- **Admin** : bibliothèque **supabase-js 2.121.0**, chargée depuis `cdn.jsdelivr.net` par `import()` dynamique, seulement si `config-supabase.js` est rempli. Gère aussi le lien « Mot de passe oublié » (événement `PASSWORD_RECOVERY`, écran « Nouveau mot de passe »).
- **Source des sacs** (`assets/js/commun.js`, `N.chargerCatalogue`), dans cet ordre :
  1. Supabase si configuré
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
- Dans Supabase, `id` est la clé primaire de la table `sacs`.
- Les familles de couleur possibles sont dans `config.js` (`familles`).

## Règles importantes du code
- **Les prix viennent toujours des données.** Le panier (localStorage `nub-di-panier-v2`) ne garde que `{sac, couleur, qte}`. L’ancien panier `nub-di-cart-v1` est migré.
- Pas d’`innerHTML` avec des données : construire les éléments avec `textContent`.
- **Livraison** : même logique que l’ancien `delivery.js` :
  - 5 h d’offre gratuite à partir de la 1re visite sur l’appareil (clé `nub-di-first-visit-v1`)
  - ensuite 1 500 F CFA à Abidjan et 2 000 F CFA aux alentours
  - c’est compté côté navigateur, donc contournable (choix commercial, ne peut pas être verrouillé sans serveur)
- **CSP** (`_headers`, `.htaccess`) : autorise `*.supabase.co` (base, connexion, photos) et `cdn.jsdelivr.net` (supabase-js). Les scripts intégrés (pixel, `NUBDI_RACINE`) sont autorisés par empreinte sha256. **Recalculer les empreintes si on modifie ces scripts.**
- `index.html` et `sac.html` sont maintenus à la main. Le contenu des sacs est affiché en JS depuis les données.
- `supabase/schema.sql` : lecture publique des sacs visibles (et des avis visibles avec accord), écriture admin seulement, contrôles `check`. Toute nouvelle propriété d’un sac demande une nouvelle colonne (ALTER TABLE dans le SQL Editor), son ajout dans `donneesSac()` et `COLONNES_SAC` (admin.js) et dans la lecture de commun.js.

## Ce qui reste à faire par le développeur
1. Créer le projet Supabase, coller `supabase/schema.sql`, créer le compte admin et sa ligne dans `admins` : README, étapes 1 à 3.
2. Remplir `assets/js/config-supabase.js` (URL + clé publishable). **Jamais la clé secret ou service_role.**
3. Relier le dépôt à Cloudflare Pages (aucun build) : README, étape 4.
4. Étapes 1, 2 et import des 15 sacs : faits le 1er janvier 2027. Le bouton d’import n’apparaît plus que si la liste est vide.
5. Décider du domaine nub-di.com (DNS) avec la cousine.

## Questions ouvertes
- **Livraison** : l’ancien site dit à la fois « offre de bienvenue » et « 5 h puis 1 500 / 2 000 F CFA ». C’est la même règle, reprise telle quelle. Garder le compte à rebours ou passer à une règle fixe ?
- Lien ou QR code Wave Business.
- Textes de la politique d’échange et avis clientes (sections masquées dans `index.html`, marquées EMPLACEMENT).

## Tester
- `python _outils/serveur_cloudflare.py` dans le dossier (imite Cloudflare : adresses, CSP, 404), puis http://localhost:8000 et http://localhost:8000/admin/.
- Sans Supabase configuré, l’admin propose un mode démonstration (localStorage).

## Convention du développeur SJRAFOB (tous ses projets)
- Signature développeur discrète en pied de page : « Site réalisé par SJRAFOB », lien vers https://sjrafob.github.io (nouvel onglet, `rel="noopener"`).
- `<meta name="author" content="SJRAFOB">` dans les pages et un fichier `humans.txt` à la racine.
- Ne jamais écrire son vrai nom dans le code ou le site.

## Charte graphique (reprise du site d'origine)
Les couleurs, polices et boutons reprennent à l'identique l'ancien nub-di.com : fond blanc, texte #26221f, bouton Commander #28231f (carré, sans arrondi), bandeau livraison #f7f4ef, bloc marque #f8f5f0, séparateurs #e9e4de, Georgia pour les titres et Arial pour le texte. Les variables sont en tête de assets/css/style.css. Ne pas changer cette charte sans l'accord de la propriétaire.

Version plus vivante (déc. 2026), dans la même famille de couleurs : crème #f8f5f0, lin #efe8df, sable #e4d9cb, bandeau sombre cacao #28231f (section livraison). Accueil : vitrine qui fait défiler 6 sacs (catalogue.js), cartes avec 2e photo au survol, étiquette, ajout rapide au panier sans ouvrir le tiroir, apparition au défilement. Tout est en CSS et JS sans bibliothèque, et tout mouvement est coupé si le téléphone demande « réduire les animations ».

Champ `badge` d'un sac : '' (aucun), 'Nouveau', 'Populaire' ou 'Édition limitée'. Il est choisi par la propriétaire dans l'admin (« Étiquette sur la photo ») et vide par défaut. Ne jamais en remplir un sans son accord. La contrainte `check` de la table `sacs` n'accepte que ces valeurs.

Logo : monogramme « ND » fourni par la boutique, détouré et teinté en cacao #28231f (assets/img/logo-nubdi-monogramme.png et logo-nubdi-complet.png en grande taille). En-tête foncé du site et de l'admin : logo-entete-clair.png (logo-entete.png : version foncée). Icônes : crème avec ND cacao pour le site, cacao avec ND crème pour l'admin (assets/img/icones/, favicon-32/48.png, favicon.ico, apple-touch-icon.png).

## Ajouts du 16 décembre 2026
- Livraison : prix par commune depuis Adjamé (1 500 proches / 2 000 éloignées et hors Abidjan), classement à vol d’oiseau à valider par la boutique. Le bandeau dit « 1 500 FCFA ou 2 000 FCFA selon la commune », calculé depuis `frais`.
- Cartes en relief : classe `relief` posée par `N.relief` (commun.js) sauf si prefers-reduced-motion. Variables `--tx/--ty` (souris ou doigt), `--gx/--gy` sur :root (inclinaison du téléphone, Android seulement, sans demande d’autorisation). Photos en `mix-blend-mode: multiply` sur fond de studio crème ; la 2e vue masque la 1re via la classe `vue2`.
- Six pages d’information générées par un script (même tête que index.html, mêmes scripts sauf catalogue.js, donc mêmes hachages CSP). Emplacements `.a-completer` à remplir. Fondatrice : ne pas la nommer sur le site (ni photo ni nom) tant qu’elle n’a pas donné son accord ; éditeur affiché : NUB DI. Boutique : Forum d’Adjamé, à côté de la banque au pied du forum, lundi au samedi 9 h à 16 h 30. Livraison 24 à 48 h max. Échange si défaut signalé dans les 2 jours ; sans défaut et payé : ni repris ni remboursé.
- Paiement Wave automatique (31 déc. 2026) : programmé dans la fonction `commandes`, éteint (`paiement.waveApi.actif: false`, README étape 8). Une commande n'est « payée » que sur message signé de Wave ou relecture chez Wave, montant exact ; l'adresse `?paiement=ok` ne prouve rien. Aucune clé dans le code public.

## Ajout du 17 décembre 2026 : bouton EN / FR
- Bouton « EN » à côté du panier (classe `.langue-bouton`, attribut `data-langue`). Français par défaut ; le choix est gardé dans localStorage `nubdi-langue`.
- `assets/js/langue.js` (chargé dans le head, sans defer) gère le bouton et charge `assets/js/langue-en.js` seulement en anglais.
- `langue-en.js` est généré : modifier `_outils/langue/textes-en.json` ou `_outils/langue/moteur.js`, puis lancer `python3 _outils/langue/faire-en.py` (il liste les textes de sacs sans traduction).
- Un sac ajouté dans l'admin reste en français tant que ses textes ne sont pas ajoutés à `textes-en.json`.
- Les messages WhatsApp envoyés à la boutique et l'admin restent en français.
- Dans panier.js, ne jamais tester le texte affiché (il peut être traduit) : utiliser `dialog.dataset.vue`.
