# Reality Scanner — iPhone-first

Application web progressive (PWA) en français, publiée sur GitHub Pages.

## Frontend
- Capture photo iPhone ou sélection galerie.
- Aperçu, validation du type et taille (12 Mo max).
- Champ de contexte et écran de résultat.
- La clé API n'est jamais placée dans le navigateur.

## Moteur IA — passerelle Cloudflare Worker + Gemini
Une passerelle serveur est fournie dans `worker/src/index.js`. Elle conserve la clé Google hors du code public.

### Déploiement
1. Créer un compte Cloudflare gratuit et ouvrir Workers & Pages.
2. Créer un Worker nommé `reality-scanner-ai`.
3. Coller le contenu de `worker/src/index.js` dans l'éditeur et déployer.
4. Dans Settings → Variables and Secrets, ajouter `GEMINI_API_KEY` comme **Secret**.
5. Tester l'URL HTTPS du Worker en GET : elle doit renvoyer `{"status":"ok"}`.
6. Copier l'URL du Worker dans la constante `AI_ENDPOINT` au début de `app.js`, puis enregistrer le fichier sur GitHub.
7. Actualiser le site. Si l'ancienne version reste en cache, fermer/réouvrir le site ou vider les données du site.

### Clé Gemini et coût
Créer une clé sur https://aistudio.google.com/apikey. Gemini API propose un niveau gratuit sur certains modèles/projets, avec quotas et éligibilité variables. Vérifier le niveau affiché dans AI Studio avant utilisation. Ne pas activer la facturation si l'objectif reste strictement 0 €.

### Limites et sécurité
- Cloudflare Workers Free annonce 100 000 requêtes/jour, avec limites techniques ; cela ne rend pas le fournisseur IA illimité.
- L'accès gratuit Gemini peut ne pas être disponible pour tous les comptes/projets et les quotas peuvent changer.
- Le Worker limite l'origine CORS au site GitHub Pages, mais CORS n'est pas une authentification : un endpoint public peut être appelé hors navigateur. Avant diffusion publique, ajouter une protection anti-abus et des limites de débit.
- Une fois configuré, les photos sont envoyées à Google pour analyse. Informer les utilisateurs et définir une politique de confidentialité/rétention avant ouverture au public.
- Les réponses IA sont indicatives, jamais un substitut à un professionnel pour les risques électriques, gaz, structure, santé ou sécurité.

## Publication GitHub Pages
Settings → Pages → Deploy from a branch → main → /(root).
