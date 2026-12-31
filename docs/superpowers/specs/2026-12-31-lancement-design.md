# Lancement de NUB DI sur nub-di.com : cadrage

**But.** La boutique veut utiliser cette version en 2027. On corrige ce qui gêne une vente, on met en ligne, puis on améliore le design et les widgets par petites mises à jour. Validé par SJRAFOB le 31 décembre 2026.

**Ordre validé**
1. Corrections bloquantes (plan : `docs/superpowers/plans/2026-12-31-corrections-lancement.md`).
2. Supabase, Cloudflare Pages, test complet, puis domaine (`docs/MISE-EN-LIGNE.md`).
3. Design : en-tête fin, menu court, sac visible plus vite à l'accueil, cartes avec un seul bouton principal.
4. Widgets (blocs interactifs du site) : WhatsApp flottant, calculateur de livraison par commune sur la fiche, favoris, « Vus récemment », « Ouvert / fermé » avec itinéraire, partage d'un sac sur WhatsApp.
5. Plus tard : avis clientes, paiement Wave.

**Contraintes.** Mêmes couleurs et mêmes polices. Aucun framework, aucun build. Textes français avec traduction anglaise. Signature SJRAFOB, jamais le vrai nom. Aucun avis ni information inventés.

**Hors périmètre.** Modifier l'ancien site, paiement en ligne.

**Approches.** Lancer d'abord, améliorer ensuite (retenu : la boutique s'en sert plus tôt). Tout finir avant de lancer (écarté : l'ancien site reste plus longtemps).
Fichiers internes sur Cloudflare : règles `_redirects` (retenu, sans build) ou copie dans un dossier `dist` (écarté, ajoute un build).

**À vérifier par la boutique.** Un nom proche de « Jacques Esteres » est lisible sur le sac Aura alors que le site le présente comme un sac NUB DI.
