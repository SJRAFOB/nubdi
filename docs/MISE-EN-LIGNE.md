# Mise en ligne de NUB DI : liste à suivre

Le détail des étapes Supabase et Cloudflare est dans `README.md`. Ici : l'ordre, qui fait quoi, et le domaine.

## 1. Comptes (SJRAFOB)
- [x] Créer le projet Supabase (README, étape 1).
- [x] Coller `supabase/schema.sql` dans SQL Editor (étape 2).
- [x] Créer un compte admin, sa ligne dans `admins`, couper les inscriptions (étape 3).
- [ ] Créer le compte de la gérante de la même façon, quand elle commence à utiliser l'admin.
- [x] Mettre l'URL et la clé **publishable** dans `assets/js/config-supabase.js`. Jamais la clé secret ou service_role.
- [x] Relier le dépôt à Cloudflare Pages, sans build (étape 4) : https://nubdi.pages.dev, le 1er janvier 2027.
- [ ] Supabase → Authentication → URL Configuration : Site URL `https://nubdi.pages.dev`, Redirect URL `https://nubdi.pages.dev/admin/`.

## 2. Contrôle sur l'adresse pages.dev
- [x] Importer les 15 sacs (étape 5).
- [ ] Noter une commande d'essai, puis l'annuler. Changer un horaire dans Réglages : le pied de page change.
- [ ] Changer un prix dans l'admin : il change sur le site.
- [ ] Marquer une couleur épuisée : l'ajout au panier est bloqué. Remettre ensuite.
- [ ] Ajouter une photo depuis un téléphone.
- [ ] Vraie commande de test sur Android et iPhone, et depuis un lien ouvert dans Instagram et Facebook.
- [x] `/CLAUDE.md` et `/supabase/schema.sql` renvoient à l'accueil. `/nimporte` affiche « Cette page n'existe pas ».
- [ ] Mode avion : une page déjà visitée s'ouvre encore.

## 3. Accord de la boutique
- [ ] Prix des 15 sacs et couleurs épuisées.
- [ ] Prix de livraison par commune, y compris 3 000 F CFA à Grand-Bassam.
- [ ] Fin de la livraison gratuite pendant 5 h : l'ancien site l'annonce encore.
- [ ] Nom d'une autre marque visible sur le sac Aura : peut-elle le vendre sous le nom NUB DI ?
- [ ] Mentions légales : e-mail et RCCM, s'ils existent.
- [ ] Date de livraison estimée et option cadeau : oui ou non (Réglages).
- [ ] Nouvel en-tête foncé et fond à monogrammes.

## 4. Domaine nub-di.com
Relevé public du 31 décembre 2026 : domaine chez **Porkbun**, expire le **11 octobre 2027**, DNS chez Porkbun. Des redirections d'e-mail Porkbun sont déclarées (`fwd1.porkbun.com`, `fwd2.porkbun.com`) : si la boutique reçoit du courrier sur une adresse @nub-di.com, il faut les garder.

- [ ] Vérifier que la boutique a accès au compte Porkbun, que le domaine est à son nom et que le renouvellement est réglé.
- [ ] Faire une capture de toute la page DNS de Porkbun. C'est le retour en arrière.
- [ ] Cloudflare → **Add a domain** → `nub-di.com`, plan Free. Dans la liste importée, vérifier les deux lignes MX et la ligne TXT `v=spf1 include:_spf.porkbun.com ~all` : les ajouter si elles manquent.
- [ ] Porkbun → **Authoritative Nameservers** : remplacer par les deux serveurs donnés par Cloudflare. L'ancien site continue de s'afficher.
- [ ] Quand Cloudflare indique le domaine actif : projet Pages → **Custom domains** → `nub-di.com`, puis `www.nub-di.com`. **C'est à ce moment que le nouveau site remplace l'ancien.**
- [ ] Rediriger `www` vers `nub-di.com` (Rules → Redirect Rules).
- [ ] Envoyer un e-mail de test si une adresse @nub-di.com est utilisée.

## 5. Juste après
- [ ] Supabase → URL Configuration : Site URL `https://nub-di.com`, Redirect URL `https://nub-di.com/admin/`.
- [ ] `mentions-legales.html` : et `confidentialite.html` : remplacer GitHub Pages par Cloudflare Pages (et la phrase anglaise dans `textes-en.json`).
- [ ] Google Search Console : ajouter le domaine et envoyer `https://nub-di.com/sitemap.xml`.
- [ ] Imprimer les étiquettes QR (elles contiennent l'adresse du site).
- [ ] Meta Events Manager : vérifier que PageView arrive.

## 6. E-mails automatiques des commandes
- [ ] Choisir avec la boutique l'adresse qui reçoit les commandes.
- [ ] Suivre le `README.md`, étape 7 (Resend, secrets, fonction, `commandes: true`).
- [ ] Commande de test : e-mail à la boutique, e-mail à la cliente, puis confirmation depuis l'admin.

## 7. Paiement automatique avec Wave
- [ ] Compte Wave Business de la boutique, avec l'API Checkout.
- [ ] Suivre le `README.md`, étape 8 (clés, webhook, `waveApi: { actif: true }`).
- [ ] Un vrai petit achat, puis le rembourser dans Wave Business.

**Revenir en arrière :** retirer le domaine du projet Pages et remettre dans le DNS les enregistrements de la capture.
