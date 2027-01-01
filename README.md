# NUB DI — site de la boutique et administration

Nouveau site de la boutique de sacs à main **NUB DI** (Abidjan) : site public installable sur téléphone, et administration installable elle aussi, pour gérer les sacs sans toucher au code.

- **Site public** : `index.html` (collection, filtres prix et couleur, tri), `sac.html?modele=…` (page d’un sac), panier, commande groupée sur WhatsApp.
- **Administration** : `admin/` — ajouter, modifier, masquer ou supprimer un sac ; prix, photos, couleurs, « épuisé », avis clientes.
- **Données** : une seule source pour les sacs.
  - Une fois Supabase configuré : la **base Supabase** (tables `sacs` et `avis`, remplies depuis l’admin).
  - Avant cela, ou en secours : `assets/data/produits.json`.
- **Photos** : les 238 photos actuelles sont dans le site en WebP. Les nouvelles photos ajoutées depuis l’admin vont dans **Supabase Storage** (bucket `photos`).
- **Hébergement** : **Cloudflare Pages**, relié au dépôt GitHub. Aucun framework, aucune commande de build : le dossier est publié tel quel.

> **Choix des photos : Supabase Storage plutôt que Cloudinary.** Un seul compte et une seule connexion (celle de l’admin), et seul le compte admin peut envoyer une photo, alors qu’avec Cloudinary il fallait un deuxième compte et un « preset » ouvert que n’importe qui pouvait utiliser.

Rien n’est publié tant que les étapes ci-dessous ne sont pas faites. Aucune clé réelle n’est incluse.

---

## Ce qu’il faut faire (une seule fois)

Comptez environ 30 minutes. Tout est gratuit : Supabase plan **Free**, Cloudflare Pages plan **Free**. Pas de carte bancaire.

### Étape 1 — Créer le projet Supabase
1. Aller sur https://supabase.com/dashboard et se connecter (compte GitHub ou e-mail).
2. **New project** → nom par exemple `nubdi-boutique`, un mot de passe de base de données solide (à garder de côté, il ne sert pas dans le site), région proche de la Côte d’Ivoire, par exemple **West EU (Paris)** ou **Central EU (Frankfurt)**.
3. Quand le projet est prêt : **Project Settings → API Keys** (ou bouton **Connect**). Copier :
   - l’**URL du projet** (`https://xxxxxxxx.supabase.co`) ;
   - la clé **publishable** (`sb_publishable_…`). Si le projet n’affiche que les anciennes clés, prendre la clé **anon public**.
4. Les coller dans **`assets/js/config-supabase.js`** : `url` et `cle`.
   - **Ne jamais** y mettre la clé **secret** ni la clé **service_role** : elles donnent tous les droits sur la base.
   - La clé publishable n’est pas un mot de passe : elle est faite pour être dans le site. La sécurité vient des règles RLS de l’étape 2.

### Étape 2 — Créer les tables, les règles et le bucket de photos
1. Menu **SQL Editor → New query**.
2. Coller **tout** le contenu du fichier **`supabase/schema.sql`**, puis **Run**. Le message attendu est « Success. No rows returned ».
   - Tables `sacs`, `avis` et `admins`, avec la sécurité RLS (Row Level Security) activée.
   - Lecture : tout le monde voit les sacs visibles, et les avis visibles avec l’accord de la cliente.
   - Écriture (sacs, avis, photos) : seulement le compte administrateur.
   - Bucket public `photos` (5 Mo maximum par photo, JPG, PNG ou WebP).
3. Le script peut être relancé sans danger : il ne supprime aucune donnée.

### Étape 3 — Créer le compte administrateur
1. Menu **Authentication → Users → Add user → Create new user**. Saisir l’e-mail de la gérante et un mot de passe solide (12 caractères ou plus). Cocher **Auto Confirm User**.
2. Retourner dans **SQL Editor** et lancer cette ligne, avec la bonne adresse :
   ```sql
   insert into public.admins (user_id) select id from auth.users where email = 'adresse@exemple.com';
   ```
   Le message attendu est « Success. 1 row affected » (si c’est 0, l’adresse ne correspond pas au compte).
3. **Authentication → Sign In / Providers** : désactiver **Allow new users to sign up**. Ainsi, personne ne peut se créer un compte. (Même avec un compte, il ne pourrait rien modifier : il n’est pas dans `admins`.)
4. **Authentication → URL Configuration** :
   - **Site URL** : l’adresse du site, par exemple `https://nubdi.pages.dev` (puis `https://nub-di.com` le jour où le domaine est branché) ;
   - **Redirect URLs** : ajouter `https://nubdi.pages.dev/admin/` et `http://localhost:8000/admin/`. C’est la page où arrive le lien « Mot de passe oublié ».
5. À savoir : le service d’e-mail gratuit de Supabase envoie très peu de messages et seulement aux adresses de l’équipe du projet. Pour que « Mot de passe oublié » marche pour la gérante, il faut brancher un service d’e-mail (Authentication → Emails → **SMTP Settings**, par exemple Brevo ou Resend, gratuits). Sinon, changer son mot de passe soi-même dans **Authentication → Users**.

### Étape 4 — Mettre en ligne sur Cloudflare Pages
1. Aller sur https://dash.cloudflare.com → **Workers & Pages → Create → Pages → Connect to Git** (pas « Workers »).
2. Autoriser GitHub et choisir le dépôt **`SJRAFOB/nubdi`**.
3. Réglages du build :
   - **Production branch** : la branche principale (`main`) ;
   - **Framework preset** : **None** ;
   - **Build command** : laisser **vide** ;
   - **Build output directory** : laisser **vide** (ou `/`), c’est la racine du dépôt.
4. **Save and Deploy**. Le site est en ligne sur `https://nubdi.pages.dev` (ou un nom proche si celui-ci est pris). Chaque push sur la branche principale le met à jour ; les autres branches ont une adresse d’aperçu.
5. Le fichier **`_headers`** applique tout seul les en-têtes de sécurité (CSP, HSTS…). Rien à régler.
6. Si l’adresse n’est pas `nubdi.pages.dev`, mettre la vraie adresse dans Supabase (étape 3, point 4).
7. Pour `nub-di.com`, suivre **`docs/MISE-EN-LIGNE.md`** (partie domaine). Cela demande de changer les DNS du domaine : c’est une décision à prendre avec la gérante. Penser alors à changer l’hébergeur dans `mentions-legales.html` (aujourd’hui GitHub Pages).

### Étape 5 — Importer les 15 sacs actuels
1. Ouvrir **`/admin/`** sur le site en ligne (ou en local, voir « Tester sur l’ordinateur »), se connecter avec le compte de l’étape 3.
2. **Outils → Importer les sacs de départ** (le bouton n’apparaît que si la liste est vide). Les 15 sacs et leurs 62 couleurs sont copiés dans Supabase. Les photos actuelles restent servies par le site.
3. Ouvrir le site : il lit maintenant les sacs dans Supabase. Si Supabase ne répond pas, le site affiche automatiquement `produits.json`.
4. Vérifier dans Supabase : **Table Editor → sacs** montre 15 lignes.

### Étape 6 — Installer sur le téléphone
Le site et l’admin s’installent **séparément**, chacun avec son icône. L’admin a une icône foncée marquée « ADMIN ».
- **Android (Chrome)** : ouvrir la page → menu ⋮ → **Installer l’application** ou **Ajouter à l’écran d’accueil**.
- **iPhone (Safari)** : ouvrir la page → bouton **Partager** → **Sur l’écran d’accueil**.
L’installation demande un site en **https** (c’est le cas sur Cloudflare Pages).

### Étape 7 — E-mails automatiques des commandes
Une fois allumé : chaque commande est enregistrée, la boutique reçoit un e-mail, la cliente aussi (si elle a donné son adresse). Quand la boutique touche « Confirmer la commande » dans l’admin, la cliente reçoit la confirmation. WhatsApp marche comme avant. À faire après les étapes 1 à 5 et une fois `nub-di.com` géré par Cloudflare.
1. Créer un compte sur **resend.com**. Le plan gratuit est limité à 100 e-mails par jour et 3 000 par mois ; une commande en utilise 2 ou 3.
2. Resend → **Domains → Add domain** → `nub-di.com`, puis recopier dans Cloudflare (DNS) les lignes affichées. **Garder** les lignes e-mail de Porkbun déjà présentes. Attendre « Verified ».
3. Resend → **API Keys** → créer une clé avec le droit **Sending access** seulement, limitée à `nub-di.com`.
4. Supabase → **SQL Editor** : relancer tout `supabase/schema.sql` (il ajoute la table `commandes`, sans rien effacer).
5. Supabase → **Edge Functions → Secrets** : créer `RESEND_API_KEY` (la clé), `EMAIL_BOUTIQUE` (l’adresse qui reçoit les commandes) et `EMAIL_EXPEDITEUR` (`NUB DI <commandes@nub-di.com>`). **Ces valeurs ne vont jamais dans le site ni sur GitHub.** Pour essayer depuis l’adresse `pages.dev`, ajouter `SITES_AUTORISES` avec cette adresse, puis le retirer.
6. Supabase → **Edge Functions → Deploy a new function**, nom **`commandes`** : coller tout `supabase/functions/commandes/index.ts`, déployer, puis désactiver **Verify JWT** dans ses réglages (la fonction vérifie elle-même ses droits).
7. Dans `assets/js/config-supabase.js`, mettre `commandes: true`, puis `python _outils/version.py` et envoyer sur GitHub. La page Confidentialité se met à jour toute seule.
8. Passer une vraie commande avec sa propre adresse, vérifier les deux e-mails (et les indésirables), puis la confirmer dans l’admin.

Tests de la fonction, sans compte ni envoi : `node --test _outils/tests/commandes.test.mjs`. Les prix de livraison de l’onglet **Réglages** sont utilisés par la fonction ; ceux de `config.js` et du haut de la fonction sont le secours et doivent rester identiques entre eux (ce test signale un oubli).

### Étape 8 — Paiement automatique avec Wave
La cliente choisit « Payer maintenant avec Wave », paie le total dans Wave et revient sur le site. Wave prévient la fonction par un message signé : la commande passe à « Payée », puis les e-mails partent. Le paiement à la livraison reste proposé. À faire après l’étape 7.
1. Ouvrir un compte **Wave Business** au nom de la boutique et vérifier auprès de Wave que l’API Checkout est disponible pour lui, ainsi que les frais.
2. Wave Business → **Développeurs → API Keys** : créer une clé qui a accès **seulement à Checkout** (jamais Payout), avec la **signature des demandes** activée. La clé et son secret ne s’affichent qu’une fois.
3. Wave Business → **Webhooks → Add New Webhook** : adresse `https://VOTRE-PROJET.supabase.co/functions/v1/commandes`, stratégie **Signing Secret**, événement `checkout.session.completed`. Noter le secret affiché.
4. Supabase → **Edge Functions → Secrets** : `WAVE_API_KEY`, `WAVE_SIGNING_SECRET` (étape 2) et `WAVE_WEBHOOK_SECRET` (étape 3). **Jamais dans le site, sur GitHub, dans un message ou un chat.**
5. Relancer `supabase/schema.sql` si la table `commandes` n’existe pas encore, et redéployer la fonction `commandes`.
6. Dans `assets/js/config.js`, mettre `waveApi: { actif: true }`, puis `python _outils/version.py` et envoyer sur GitHub.
7. Faire un vrai achat du sac le moins cher, vérifier l’admin et les e-mails, puis se rembourser dans Wave Business.

Bon à savoir : un montant différent du total n’est jamais accepté comme payé, la boutique reçoit une alerte. Les remboursements se font à la main dans Wave Business. Si une commande reste « Paiement en attente », le bouton « Vérifier le paiement » de l’admin interroge Wave. Ne pas activer la liste d’adresses IP de Wave : l’adresse des fonctions Supabase n’est pas fixe.

### Autres hébergeurs
- **GitHub Pages** (adresse actuelle `sjrafob.github.io/nubdi`) : marche aussi, mais n’applique pas `_headers` (pas de CSP par en-tête).
- **Apache / cPanel** : le fichier `.htaccess` applique les en-têtes de sécurité.

---

## Utilisation au quotidien (pour la gérante)
- **Changer un prix** : Admin → toucher le sac → Prix → **Enregistrer**. Le site est à jour aussitôt.
- **Noter une commande** : Accueil → **+ Noter une commande**. « Remplir avec un message WhatsApp » lit le message préparé par le site. La commande apparaît ensuite dans **Commandes**, avec trois messages WhatsApp prêts à relire et envoyer.
- **Horaires, jours de fermeture, prix de livraison** : onglet **Réglages**. Le site change aussitôt.
- **Changer son mot de passe** : **Réglages → Mon compte**. Pour une nouvelle gérante, lui donner le lien `…/admin/#mot-de-passe` : l’écran s’ouvre juste après sa première connexion.
- **Date de livraison estimée et option cadeau** : deux interrupteurs dans **Réglages**, éteints au départ.
- **Image pour statut WhatsApp et étiquettes QR** : en bas de l’**Accueil**. Attendre l’adresse nub-di.com avant d’imprimer toutes les étiquettes.
- **Couleur épuisée** : Sacs → **Stock rapide** → toucher la couleur. Le site affiche « Épuisé » et bloque l’ajout au panier.
- **Cacher un sac sans le supprimer** : décocher **Visible sur le site**.
- **Ajouter un sac** : **+ Ajouter un sac** → nom, prix, puis pour chaque couleur : nom, teinte, famille (pour le filtre), photos (depuis la galerie ou l’appareil photo), description.
- **Ordre de la collection** : flèches ↑ ↓ dans la liste.
- **Étiquette sur la photo** : dans la fiche du sac, choisir « Nouveau », « Populaire » ou « Édition limitée ». Elle s’affiche dans le coin de la photo. Laisser « Aucun » pour ne rien afficher (réglage par défaut).
- **Sauvegarde** : Outils → **Télécharger une sauvegarde**. Ce fichier peut remplacer `assets/data/produits.json`.

Sans Supabase configuré, l’admin propose un **mode démonstration**. Les changements restent sur l’appareil et ne sont pas publiés. Le site affiche alors un bandeau jaune pour le rappeler.

## Réglages courants : `assets/js/config.js`
Numéro WhatsApp, livraison (offre de bienvenue de 5 h, frais 1 500 / 2 000 F CFA), lien et QR code **Wave** (l’option Wave n’apparaît que s’ils sont remplis), réseaux sociaux, familles de couleur.

**Horaires et prix de livraison : ils se changent dans l’admin (Réglages).** Les valeurs de `config.js` servent seulement si la base ne répond pas.

**Livraison par commune.** Les prix sont comptés depuis la boutique à Adjamé, dans `assets/js/config.js` (`frais` et `zones`, même identifiant) :
- 1 500 F CFA : Adjamé, Plateau, Attécoubé, Abobo, Yopougon, Cocody, Treichville, Marcory
- 2 000 F CFA : Koumassi, Port-Bouët, Bingerville, Anyama, Songon, « Alentours / hors Abidjan »

Classement fait à vol d’oiseau (coordonnées Wikipédia/Wikidata), pas par la route : à faire valider par la boutique. Pour changer une commune de groupe, changer seulement son prix dans `frais`. Le panier affiche le prix de la commune choisie et l’ajoute au message WhatsApp ; la page « Livraison et retours » affiche la liste toute seule.

**Promo « livraison gratuite » (éteinte).** L’ancien site offrait la livraison pendant 5 h après la première visite. Elle est éteinte : aucune mention de livraison gratuite n’apparaît, ni sur le site ni dans les messages WhatsApp. Pour la relancer (par exemple début 2027), dans `assets/js/config.js` mettre `offreBienvenue: true` (et changer `dureeOffreHeures` si besoin), puis lancer `python _outils/version.py` pour que les téléphones prennent la nouvelle version. Le bandeau, le panier et les messages affichent alors l’offre et son compte à rebours.

**Paiement automatique par Wave (éteint).** Programmé, à allumer avec `paiement.waveApi.actif` : voir l’étape 8.

## Pages d’information
`a-propos.html`, `livraison-retours.html`, `contact.html`, `faq.html`, `mentions-legales.html`, `confidentialite.html`. Elles sont reliées depuis le menu et le pied de page. Les informations encore manquantes sont marquées en jaune « [À COMPLÉTER : …] » : chercher ce texte dans les fichiers et le remplacer. Les pages légales sont un texte de base, pas un avis juridique.

## Tester sur l’ordinateur
```bash
cd NUBDI
python _outils/serveur_cloudflare.py
```
Ouvrir http://localhost:8000. L’admin est sur http://localhost:8000/admin/. Pour tester le lien « Mot de passe oublié » en local, ajouter `http://localhost:8000/admin/` dans les Redirect URLs (étape 3).

---

## Sécurité
Ce qui est en place :
- **Règles RLS strictes** (`supabase/schema.sql`) :
  - lecture publique des seuls sacs visibles, et des avis visibles avec accord
  - écriture (sacs, avis, photos) réservée aux comptes listés dans `admins`, qu’on ne peut ajouter que depuis le SQL Editor
  - contrôle des champs et des tailles (contraintes `check`)
  - création de compte désactivée (étape 3)
- **Prix toujours recalculés depuis les données** : le panier garde seulement le sac, la couleur et la quantité. Une cliente ne peut pas modifier le prix qui part dans le message WhatsApp. Sur l’ancien site, le prix était lu dans le navigateur.
- **En-têtes de sécurité** (`_headers` pour Cloudflare Pages, `.htaccess` pour Apache) :
  - CSP qui n’autorise que le site, Facebook (pixel), Supabase (`*.supabase.co`) et la bibliothèque supabase-js de l’admin (`cdn.jsdelivr.net`)
  - HSTS, anti-iframe, nosniff, Referrer-Policy
  - La CSP autorise les deux petits scripts intégrés aux pages (pixel Facebook, chemin du site) par leur empreinte sha256. **Si on modifie l’un de ces scripts dans `index.html` ou `sac.html`, il faut recalculer l’empreinte**, sinon le navigateur le bloque.
- Aucun texte saisi n’est injecté comme HTML : tout passe par `textContent` et `encodeURIComponent`.
- L’admin n’est pas indexé par Google (`noindex`, `robots.txt`).

Limites à connaître :
- L’**offre de livraison gratuite de 5 h** est comptée dans le navigateur. Une cliente qui efface ses données de navigation repart pour 5 h. C’était déjà le cas sur l’ancien site, et cela ne peut pas être verrouillé sans serveur. C’est un choix commercial à confirmer.
- La clé publishable est visible dans le code : c’est normal, elle ne donne que les droits permis par la RLS.
- Un projet Supabase gratuit est **mis en pause après 7 jours sans aucune activité**. Le site affiche alors `produits.json` et l’admin ne se connecte plus : relancer le projet avec **Restore** dans le tableau de bord Supabase.

## Photos
- 238 photos d’origine : **174 Mo** (PNG/JPEG), conservées à part, sans modification.
- Version du site : **19 Mo** en WebP grand format (1 200 px) + **5 Mo** de vignettes (600 px), avec largeur, hauteur et chargement différé.
- Nouvelles photos : envoyées depuis l’admin dans Supabase Storage, en JPEG, en deux tailles : 1 600 px (`nom.jpg`) et 600 px pour les cartes (`nom-mini.jpg`). Le plan gratuit donne 1 Go de stockage, assez pour plusieurs milliers de photos.
- Retirer une photo d’un sac dans l’admin ne l’efface pas du bucket (Storage → photos) : on peut faire le ménage à la main de temps en temps.
- `_outils/optimiser_images.py` : pour convertir à la main de nouvelles photos locales en WebP, si besoin.

## Structure
```
index.html, sac.html        pages du site (contenu affiché depuis les données)
manifest.webmanifest, sw.js application installable du site
admin/                      administration (index.html, admin.js, admin.css, manifest, sw.js)
assets/data/produits.json   catalogue de départ (secours et import)
assets/js/config.js         réglages courants
assets/js/config-supabase.js adresse et clé publique Supabase (à remplir)
assets/js/commun.js         chargement des sacs (Supabase ou produits.json), livraison, menu
assets/js/panier.js         panier et commande WhatsApp
assets/js/catalogue.js      grille, filtres, tri
assets/js/produit.js        page d’un sac, titre et données Google
assets/img/                 photos WebP, vignettes, images de partage, icônes
supabase/schema.sql         tables, règles RLS et bucket de photos (à coller dans le SQL Editor)
_headers, .htaccess         en-têtes de sécurité (Cloudflare Pages, Apache)
```

## Questions encore ouvertes
1. **Livraison** : l’ancien site affiche à la fois « livraison gratuite pendant votre offre de bienvenue » et « 5 h puis 1 500 / 2 000 F CFA ». C’est la même règle (un compte à rebours de 5 h par appareil), et le nouveau site la reprend telle quelle. À confirmer : garder ce compte à rebours, ou passer à une règle fixe ?
2. **Wave** : ouvrir le compte Wave Business de la boutique (étape 8).
3. **Politique d’échange** et **avis clientes** : emplacements prêts dans `index.html` (sections masquées), textes à fournir.
4. **Domaine** : brancher nub-di.com sur Cloudflare Pages (DNS), à décider avec la gérante.


## Fiche sac, Nouveautés et avis clientes (16 décembre 2026)

- **Fiche sac** : la photo s'ouvre en plein écran (bouton en bas à droite ou toucher la photo). On touche pour zoomer, on glisse pour passer à la suivante. Les dimensions (déjà dans les données) s'ouvrent d'office.
- **« Ce qu'il peut contenir »** : nouveau champ `contenance` du sac, rempli dans l'admin. **Vide pour tous les sacs** : à remplir par la gérante après vérification (ex. « un téléphone, un portefeuille, des clés »). Tant qu'il est vide, la ligne ne s'affiche pas.
- **Nouveautés** (accueil, sous la vitrine) : les sacs avec l'étiquette « Nouveau » dans l'admin, triés par le champ « Ajouté le » (`ajouteLe`, AAAA-MM-JJ), 6 au plus. Section cachée s'il n'y en a aucun.
- **Avis clientes** : admin, bouton « Avis clientes ». Prénom, commune, texte, sac, photo et case d'accord de la cliente, obligatoire. Le site n'affiche que les avis visibles ET avec accord ; la section reste cachée sans avis. Table Supabase `avis` (règles dans supabase/schema.sql). Aucun avis n'est inventé.
- **Mode démo de l'admin** : tant que Supabase n'est pas configuré, un lien « Espace gérante (démo) » apparaît en bas du site et l'admin propose « Voir en démo » (sans mot de passe, changements gardés dans le navigateur). Lien et démo disparaissent dès que `config-supabase.js` est rempli.

### Mise à jour du 17 décembre 2026
- Étiquette « Nouveau » sur 5 modèles : PÉTALIA, SOLÉA, AURA, ÉLYA, HÉRITAGE (carte et fiche). La section Nouveautés les affiche sous la vitrine. Si un jour tous les sacs sont « Nouveau », la section se cache pour ne pas répéter la collection.
- Contenance remplie pour les 15 sacs : téléphone, clés, agenda, petit porte-monnaie, petits crayons, rouge à lèvres.
- Avis clientes : toujours vides, la section reste cachée.
