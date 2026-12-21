# A0 · Décisions de conception

Pour une décision qui change plusieurs écrans, préciser le besoin, l’option existante étudiée, le choix, ses conséquences et le test qui le protège. Si elle en remplace une autre, indiquer laquelle.

## D01 · Réutiliser le comportement et le rendu

Un contrôle peut sembler identique et perdre la gestion du focus, des gestes ou des états désactivés. Partir du [répertoire](design-system.md#répertoire-de-composants) et d’un appel en production. Configurer avant d’étendre. Extraire un usage local récurrent avant de créer une autre implémentation. Une abstraction nouvelle se justifie par un besoin précis que les composants actuels ne couvrent pas.

**Contrôle** — comparer l’usage de référence et le nouvel usage, y compris au clavier et au toucher. Un simple changement de libellé, d’options, de largeur ou de destination ne justifie pas une nouvelle famille.

## D02 · Séparer importance, géométrie et action

La répétition de boutons prioritaires dans chaque carte détourne l’attention des performances. L’ajout de série reste mineur. Un bouton d’annulation est mineur, même à côté d’une suppression. Réserver Danger à une action destructive. Un sélecteur de valeur et une commande de dépliage ont chacun leur comportement dédié.

**Contrôle** — vérifier la hiérarchie, les pastilles, les états inactifs et la largeur du pied de dialogue.

## D03 · Conserver la précision tactile pendant l’effort

Les intervalles visibles entre lignes restent activables. Les commandes de navigation disposent de secteurs jointifs et d’un espace réservé au bas de la fenêtre. La fermeture d’un panneau ne transmet pas le même appui au contrôle découvert.

**Contrôle** — tester les frontières entre lignes et le passage du clavier au chronomètre sur un petit écran.

## D04 · Préserver le contexte de travail

La sélection se fait sur une série existante après mutation. La date de travail ne change qu’au choix d’un jour. Les noms d’exercice restent intacts en base. Les règles détaillées se trouvent dans [les parcours UX](ux-rules.md).

**Contrôle** — vérifier l’affichage immédiat, la valeur persistée et le retour à l’écran appelant.
