# Reality Scanner

Application web progressive en français, optimisée pour iPhone et installable sur l'écran d'accueil.

## Fonctionnalités
- Capture photo iPhone ou sélection depuis la photothèque.
- Conversion automatique des photos compatibles iPhone (y compris les images HEIC lisibles par Safari) en JPEG optimisé avant l'envoi.
- Analyse visuelle en français avec distinction entre observations, hypothèses, conseils, estimation indicative et limites.
- Actions après analyse : approfondir l'identification, demander des conseils, estimer un prix, copier, partager ou exporter en texte.
- Historique local des 12 dernières analyses. Les résultats sont stockés sur l'appareil ; les fichiers photo ne sont pas enregistrés dans l'historique.
- Indicateur de connexion et interface adaptée au mode autonome iPhone (PWA).
- Clé Gemini conservée uniquement côté serveur dans Cloudflare Worker.

## Installation iPhone
1. Ouvrir https://a84785422-hub.github.io/Reality-Scanner/ dans Safari.
2. Appuyer sur Partager → Sur l'écran d'accueil → Ajouter.
3. L'application s'ouvre ensuite en mode autonome depuis son icône.

## Architecture IA
- Frontend : GitHub Pages.
- Backend : Cloudflare Worker à l'adresse `https://reality-scanner.a84785422.workers.dev/`.
- Modèle : `gemini-3.8-flash` via l'API Gemini `generateContent`.
- Les photos sélectionnées sont optimisées dans le navigateur puis envoyées au Worker et à Google pour analyse. Les photos ne sont pas conservées dans l'historique de l'application.

## Déploiement Worker
Le backend est dans `worker/src/index.js`. Le script `worker/deploy.sh` copie de façon masquée la variable de build Cloudflare `GEMINI_API_KEY` dans le secret runtime du Worker, puis le déploie.

Dans Cloudflare → Workers & Pages → `reality-scanner` → Settings → Build configuration :
- Root directory : `/worker`
- Deploy command : `sh deploy.sh`
- Variable/secret de build : `GEMINI_API_KEY` doit être définie.
- Garder le secret runtime `GEMINI_API_KEY` attaché au Worker.

Un GET sur l'URL Worker doit renvoyer `geminiKeyConfigured: true`. La valeur de la clé n'est jamais renvoyée.

## Coût et limites
La disponibilité, l'éligibilité au niveau gratuit et les quotas Gemini dépendent du compte/projet Google et peuvent changer. Vérifier les quotas dans Google AI Studio. Ne pas activer de facturation si l'objectif reste strictement 0 €.

Cloudflare CORS autorise le site GitHub Pages, mais CORS n'est pas une authentification. Le Worker est un endpoint public : avant diffusion à grande échelle, ajouter une protection anti-abus et un contrôle de débit. Les réponses IA sont indicatives et ne remplacent pas un professionnel pour les risques électriques, gaz, structure, santé ou sécurité.
