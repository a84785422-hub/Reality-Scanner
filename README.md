# Reality Scanner — iPhone-first

Application web progressive en français, publiée sur GitHub Pages.

## Frontend
- Capture photo iPhone ou sélection galerie.
- Aperçu, validation du type et taille (12 Mo max).
- Champ de contexte et écran de résultat.
- La clé API n'est jamais placée dans le navigateur.

## Moteur IA — Cloudflare Worker + Gemini
Le backend est dans `worker/src/index.js`. L'adresse utilisée par l'application est :
`https://reality-scanner.a84785422.workers.dev/`

### Configuration Cloudflare Builds (important)
Le secret `GEMINI_API_KEY` actuellement défini dans les variables de build est disponible pendant la compilation, mais n'est pas automatiquement transmis à l'environnement d'exécution du Worker.
Le script `worker/deploy.sh` effectue ce transfert de manière sûre :
- vérifie que la variable de build existe ;
- envoie sa valeur sur l'entrée standard de `wrangler secret put` (elle n'est ni affichée ni écrite dans Git) ;
- déploie ensuite le Worker.

Dans Cloudflare → Workers & Pages → `reality-scanner` → Settings → Build configuration :
- Root directory : `/worker`
- Deploy command : `sh deploy.sh`
- Build variable/secret : `GEMINI_API_KEY` doit rester défini.
Le nom du Worker dans `wrangler.toml` est `reality-scanner`.

Après l'enregistrement de la commande, un nouveau build doit s'exécuter. Le script crée/actualise le secret runtime du Worker avant son déploiement.

### Vérification
Un GET sur l'URL Worker doit renvoyer :
`{"status":"ok","service":"Reality Scanner AI gateway","geminiKeyConfigured":true}`
La valeur de la clé n'est jamais renvoyée.

### Clé Gemini et coût
Créer ou gérer une clé sur https://aistudio.google.com/apikey. Les quotas, modèles disponibles et l'éligibilité au niveau gratuit dépendent du compte et peuvent changer. Vérifier les conditions et le quota dans AI Studio. Ne pas activer de facturation si l'objectif reste strictement 0 €.

## Limites et sécurité
- Le Worker limite l'origine CORS au site GitHub Pages, mais CORS n'est pas une authentification : un endpoint public peut être appelé hors navigateur. Avant diffusion publique, ajouter une protection anti-abus et des limites de débit.
- Une fois configurées, les photos sont envoyées à Google pour analyse. En informer les utilisateurs et définir une politique de confidentialité/rétention avant ouverture au public.
- Les réponses IA sont indicatives, jamais un substitut à un professionnel pour les risques électriques, gaz, structure, santé ou sécurité.

## Publication GitHub Pages
Settings → Pages → Deploy from a branch → main → /(root).
