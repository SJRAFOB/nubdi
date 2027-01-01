# Brancher nub-di.com sur le nouveau site

À faire avec la propriétaire, au calme, **en dehors des heures de vente**. Compter environ 30 minutes de travail, plus l'attente du changement de serveurs (souvent moins de 2 heures, parfois jusqu'à 24 heures). L'ancien site reste visible pendant toute l'attente.

Relevé public du 1er janvier 2027. **Refaire la capture de Porkbun le jour même** : elle fait foi si quelque chose a changé.

| Type | Nom | Valeur | Rôle |
|---|---|---|---|
| A | `nub-di.com` | `162.159.143.30` et `172.66.3.26` | l'ancien site |
| CNAME | `*` (donc `www`) | `uixie.porkbun.com` | page ou redirection Porkbun |
| MX | `nub-di.com` | `fwd1.porkbun.com` (10), `fwd2.porkbun.com` (20) | redirection des e-mails |
| TXT | `nub-di.com` | `v=spf1 include:_spf.porkbun.com ~all` | e-mails |
| NS | `nub-di.com` | `curitiba`, `fortaleza`, `maceio`, `salvador` (`.ns.porkbun.com`) | serveurs actuels |

DNSSEC n'est pas activé : rien à couper de ce côté.

## 1. Avant de commencer
- [ ] La propriétaire se connecte elle-même à Porkbun. Personne ne demande son mot de passe.
- [ ] Le domaine est bien dans son compte et le renouvellement automatique est réglé (expiration : 11 octobre 2027).
- [ ] Porkbun → `nub-di.com` → **DNS** : capture d'écran de toute la page.
- [ ] Porkbun → **Email forwarding** : noter si une adresse `@nub-di.com` est utilisée.
- [ ] Elle a validé les prix, les couleurs, le design et les mentions légales.
- [ ] Le site https://nubdi.pages.dev fonctionne.

## 2. Préparer Cloudflare (rien ne change encore pour les clientes)
- [ ] Dans le compte Cloudflare où se trouve le projet `nubdi` : **Add a domain** → `nub-di.com` → plan **Free**.
- [ ] Comparer la liste importée avec le tableau. Ajouter ce qui manque, surtout les deux MX et le TXT.
- [ ] Les deux lignes **A** doivent être en **DNS only** (nuage gris). En orange, l'ancien site risque d'afficher une erreur, car ses adresses appartiennent déjà à Cloudflare.
- [ ] La ligne `*` ou `www` : aussi en **DNS only**.
- [ ] Noter les deux serveurs de noms donnés par Cloudflare.

## 3. Changer les serveurs (la propriétaire, dans Porkbun)
- [ ] `nub-di.com` → **Authoritative Nameservers** → remplacer les quatre serveurs par les deux de Cloudflare → enregistrer.
- [ ] Attendre que Cloudflare affiche le domaine **Active**.
- [ ] Vérifier que l'ancien site s'ouvre toujours et qu'un e-mail de test arrive encore.

## 4. Passer au nouveau site (le vrai changement)
- [ ] Cloudflare → **Workers & Pages** → `nubdi` → **Custom domains** → **Set up a custom domain** → `nub-di.com`. Accepter le remplacement des deux lignes A. Si Cloudflare refuse, les supprimer puis recommencer.
- [ ] Même chose pour `www.nub-di.com`. Supprimer la ligne `*` vers `uixie.porkbun.com`.
- [ ] **Rules → Redirect Rules** : `www.nub-di.com` vers `https://nub-di.com`, en 301, en gardant le chemin.
- [ ] Ne pas toucher aux MX ni au TXT.

## 5. Vérifier tout de suite
- [ ] `https://nub-di.com` ouvre le nouveau site, avec le cadenas. Essayer aussi en données mobiles.
- [ ] `https://www.nub-di.com` renvoie vers `https://nub-di.com`.
- [ ] Une fiche de sac, une commande jusqu'à WhatsApp, et `https://nub-di.com/admin/`.
- [ ] Un e-mail envoyé à l'adresse `@nub-di.com`, si elle en a une, arrive bien.

## 6. Juste après
- [ ] Supabase → **Authentication → URL Configuration** : Site URL `https://nub-di.com` ; ajouter la Redirect URL `https://nub-di.com/admin/`.
- [ ] Donner la nouvelle adresse de l'admin à la propriétaire et réinstaller l'icône sur son téléphone.
- [ ] Imprimer les étiquettes QR.
- [ ] Google Search Console : ajouter le domaine, envoyer `https://nub-di.com/sitemap.xml`.
- [ ] Mettre le lien dans les bios Instagram, Facebook et TikTok, et sur la fiche Google.
- [ ] Ensuite : e-mails automatiques (`README.md`, étape 7).

## Revenir en arrière
Le plus rapide, une fois le domaine géré par Cloudflare : retirer `nub-di.com` de **Custom domains**, puis remettre les deux lignes A du tableau en **DNS only**. L'ancien site revient en quelques minutes, tant que son hébergement n'a pas été arrêté. **Ne pas résilier l'ancien hébergement avant un mois.**
