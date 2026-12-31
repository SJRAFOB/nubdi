# Corrections avant lancement : plan

**Goal:** rendre la commande fiable et le site compatible avec Cloudflare Pages.
**Architecture:** retouches des fichiers existants, sans build ni bibliothèque.
**Tech Stack:** HTML, CSS, JS ; Python pour le serveur de test.
**Spec:** `docs/superpowers/specs/2026-12-31-lancement-design.md`

## Global Constraints
- Mêmes couleurs, mêmes polices. Tout nouveau texte a sa traduction anglaise.
- Ne pas toucher aux scripts intégrés (empreintes CSP). Changer `VERSION` dans `sw.js`.

## Review Focus
- Fenêtre bloquée (navigateur de Facebook ou Instagram) : WhatsApp s'ouvre dans la page, le panier reste.
- Commune non choisie : pas de message envoyé, le total indique « hors livraison ».
- Couleur invalide venant de la base : gris, jamais injectée dans le CSS.
- Hors connexion sur `/faq` : la page s'affiche. Adresse inconnue : vraie page 404.
- Écrans de 320, 375, 900 et 1 280 px : logo et menu sur une ligne.

### Task 1 : pastilles et en-tête
- [x] `N.pastille(couleur)` accepte `#hex` et `linear-gradient(<n>deg,#hex <n>%,#hex <n>%)`, sinon `#ccc`.
- [x] Logo sur une ligne ; sur ordinateur, réseaux retirés du menu (ils sont dans le pied de page).

### Task 2 : commande
- [x] Ouvrir WhatsApp une seule fois ; vider le panier seulement sur « J’ai envoyé le message ».
- [x] Commune obligatoire, aucune choisie d'office.

### Task 3 : Cloudflare
- [x] `sw.js` : pas de réponse redirigée en cache, `/faq` retrouve `faq.html`.
- [x] `_redirects` pour les fichiers internes, `404.html`, adresses publiques sans `.html`, `pages.dev` non indexé.
- [x] `_outils/serveur_cloudflare.py` : imite Cloudflare en local.

### Task 4 : vérification et guide
- [x] Contrôles du Review Focus dans le navigateur.
- [x] `docs/MISE-EN-LIGNE.md`, README et CLAUDE.md à jour.
