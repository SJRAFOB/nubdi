/* NUB DI — adresse et clé publique du projet Supabase (à remplir, voir README.md, étapes 1 à 4).
   Tant que url est vide :
     - le site lit les sacs dans assets/data/produits.json ;
     - l'admin propose seulement le mode démonstration (rien n'est publié).
   La clé à mettre ici est la clé PUBLIQUE (« publishable », sb_publishable_…, ou l'ancienne clé « anon »).
   Elle n'est pas secrète : elle identifie le projet. La sécurité vient des règles RLS (supabase/schema.sql).
   NE JAMAIS mettre ici la clé « secret » ni la clé « service_role » : elles donnent tous les droits. */
window.NUBDI_SUPABASE = {
  url: 'https://pjfrilsqmkwrkotewosl.supabase.co',               // ex. 'https://abcdefghijklmnop.supabase.co'
  cle: 'sb_publishable_0ReyaW3EcIPo2s_KuwnYBw_T0bDXVbo',               // ex. 'sb_publishable_...' (ou la clé anon 'eyJ...')
  bucketPhotos: 'photos', // nom du bucket de photos créé par supabase/schema.sql
  commandes: false       // true = commandes enregistrées et e-mails automatiques. Seulement après le README, étape 7.
};
