/* NUB DI — clés Firebase et Cloudinary (à remplir, voir README.md, étapes 1 à 4).
   Tant que projectId est vide :
     - le site lit les sacs dans assets/data/produits.json ;
     - l'admin propose seulement le mode démonstration (rien n'est publié).
   Ces clés « web » ne sont pas des mots de passe : elles identifient le projet.
   La sécurité vient des règles Firestore (firestore.rules) et des réglages de l'upload preset Cloudinary. */
window.NUBDI_FIREBASE = {
  apiKey: '',            // ex. 'AIza...'
  authDomain: '',        // ex. 'nubdi-boutique.firebaseapp.com'
  projectId: '',         // ex. 'nubdi-boutique'
  appId: ''              // ex. '1:1234567890:web:abc123'
};

window.NUBDI_CLOUDINARY = {
  cloudName: '',         // ex. 'nubdi' (visible dans le tableau de bord Cloudinary)
  uploadPreset: ''       // nom de l'upload preset NON SIGNÉ créé à l'étape 4 (ex. 'nubdi_admin')
};
