# A0 · consignes de développement

## Reprendre A0

A0 est une PWA de musculation utilisée sur iPhone pendant les séances. Privilégier la lecture rapide, la saisie à une main et la prévention des erreurs. Vérifier la révision de travail et les changements récents avant toute édition. Une ancienne conversation ne décrit pas nécessairement la version courante.

### Réutiliser avant de créer

1. Pour toute proposition d’interface, même sans demande de code, **commencer par proposer le composant existant**. Citer son nom et un écran où il fonctionne déjà. Exemple — « Pour la durée, je reprends le sélecteur de Mésocycle et je change la liste de valeurs. »
2. Consulter le [répertoire de composants](docs/design-system.md#répertoire-de-composants), puis lire son implémentation et un appel réel. Vérifier la structure, les styles, les événements, les états et les effets sur les données. Chercher aussi dans les autres écrans si le répertoire est incomplet.
3. Réutiliser directement. Si nécessaire, paramétrer le contenu ou les callbacks. Si une capacité manque, étendre le composant commun avec un comportement par défaut compatible. Si le seul exemple est local, extraire le code commun et y raccorder les deux usages.
4. Créer un composant uniquement si les solutions précédentes sont inadaptées. Expliquer le manque concret, proposer l’option existante la plus proche et documenter la décision. Pas de copie locale de CSS, de gabarit, de gestion tactile ou de logique de clavier pour reproduire un contrôle.
5. Pour chaque évolution, vérifier un usage existant et le nouvel usage. Dans le bilan, nommer brièvement ce qui a été repris, étendu ou créé et les tests effectués. Ne pas annoncer une conformité globale à partir de la seule galerie.

### Lecture ciblée

| Besoin | Document |
|---|---|
| Trouver le code et les dépendances | [Architecture](docs/architecture.md) |
| Aspect et composants | [Design System](docs/design-system.md) |
| Interactions et exceptions | [Règles UX](docs/ux-rules.md) |
| Comprendre ou modifier un arbitrage | [Décisions](docs/decisions.md) |
| Préparer les contrôles | [Non-régression](docs/regression-tests.md) |
| Identifier les évolutions récentes | [Historique](CHANGELOG.md) |

Lire les sections utiles au changement. Actualiser le document qui porte la règle et le référencer ailleurs. Pour une livraison applicative, consigner le changement dans l’historique. Une modification exclusivement documentaire ne change pas la version du cache.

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
