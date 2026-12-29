# Reality Scanner — prototype iPhone-first

Application web progressive (PWA) responsive, conçue d'abord pour iPhone.

## Fonctionnalités présentes
- Interface française responsive.
- Capture photo avec caméra iPhone ou sélection dans la galerie.
- Aperçu et validation du type et de la taille (12 Mo maximum).
- Champ de contexte et écran de résultat en mode démo.
- Cache hors-ligne de base.
- **Aucun moteur IA n'est encore connecté** : le prototype ne prétend pas diagnostiquer une image.

## Publication gratuite avec GitHub Pages
1. Ouvrir Settings → Pages dans ce dépôt.
2. Choisir Deploy from a branch.
3. Sélectionner la branche main et le dossier / (root).
4. Enregistrer, puis attendre la publication.
5. Ouvrir l'URL HTTPS sur iPhone et choisir Partager → Sur l'écran d'accueil.

## Architecture et sécurité — prochaine phase
Le moteur de vision devra être appelé depuis un endpoint serveur, jamais directement avec une clé secrète dans le navigateur. Ajouter validation des réponses structurées, limitation de débit, contrôle des coûts, règles de confidentialité/rétention, gestion de l'incertitude et garde-fous pour l'électricité, le gaz, la structure des bâtiments et les situations médicales.

Les offres gratuites des fournisseurs peuvent changer et ne garantissent pas un usage illimité. GitHub Pages héberge gratuitement le prototype statique ; l'analyse IA peut nécessiter un service distinct.