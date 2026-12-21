# A0 · consignes de développement

## Interface

- Avant toute modification visuelle, lire [la charte A0](docs/design-system.md) et repérer le composant existant dans la galerie de Réglages → Développement → Design System.
- Partager les composants entre la galerie et les écrans. Les données de démonstration restent fictives. Pour les contrôles, consulter `components/controls.js`. Pour les cartes, les séries, les tags, les modales et le clavier, consulter les modules de `components/`.
- Utiliser les variables de rôle de `style.css`. Si une nouvelle valeur est justifiée, la définir dans la palette ou l’échelle de `:root`, documenter son usage et ajouter un exemple dans la galerie. Éviter les surcharges par écran. Conserver les couleurs métier du RPE, des supersets et du chronomètre.
- Séparer la présentation, l’importance et la largeur des boutons. Annuler est mineur. Réserver Danger aux opérations destructives et expliciter l’action dans le libellé de confirmation. Préserver les cibles de 44 px, le focus clavier visible et les noms accessibles.
- Conserver les noms d’exercice en base, le fonctionnement hors ligne et les données de l’utilisateur. Tester sur une origine isolée avec des données fictives.

## Vérification

1. Pour toute ressource modifiée mise en cache, synchroniser ses références dans `index.html` et `sw.js`, puis incrémenter CACHE_VERSION une fois pour la livraison.
2. Exécuter `python3 scripts/check_design.py` et `node --check` sur les scripts modifiés.
3. Pour une évolution visuelle, exécuter `python3 scripts/check_mobile.py` avec Playwright et Chromium. Ajouter une assertion couvrant toute régression corrigée quand c’est possible. Vérifier également l’écran réel concerné, en plus de la galerie.
4. Signaler les cas restés sans vérification, notamment sur iOS. Ne pas assouplir un contrôle pour masquer une anomalie.
