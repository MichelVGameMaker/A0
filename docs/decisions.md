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

## Calculs statistiques v96

Les objectifs musculaires comptent les séries réalisées sans RPE ou avec un RPE au moins égal au seuil local (7 initialement) et les séances distinctes en comportant. Les groupes du muscle principal suivent `CFG.decodeMuscle`. Les contributions secondaires viennent de `secondaryMuscles` et ne gonflent pas l’objectif principal. La liste par exercice conserve les séances réalisées et ne compte que les séries efficaces, comme la fiche Exercice et le suivi du Coach. Les objectifs hebdomadaires sont multipliés par la durée de la période en semaines, avec une semaine ou un mois complet pour les périodes calendaires en cours. La moyenne utilise les jours observés avec un minimum de sept jours pour éviter une projection du début de semaine. La période inclut ses deux bornes. Le réalisé s’arrête à aujourd’hui inclus, même si des séances futures sont cochées. La moyenne vaut réalisé × 7 / max(7, jours écoulés dans la période). Afficher la cible de toute la période avec au plus une décimale, sans pourcentage. Une semaine écoulée sans activité vaut zéro. Une semaine future reste vide.

Le nombre de séries, les répétitions et le volume de charge incluent aussi les séries faites sans RPE (champ absent, nul ou vide). Le RPE moyen ne divise la somme que par le nombre de séries efficaces dont le RPE est renseigné. Un zéro explicite reste sous le seuil. Sans série admissible, les trois premiers valent zéro et la moyenne est indisponible. Le 1RM, le 1RM ajusté avec RPE renseigné, le 10RM réel et la charge maximale prennent en compte toutes les séries réalisées calculables. Les estimations conservent les formules A0. Les moyennes de 1RM de l’historique sont distinctes des maxima de séance.

La variation compare la valeur affichée à la mesure précédente disponible sur le graphique, en unités du KPI et avec la même précision. La première valeur sert de référence. Deux séances de même date restent distinctes. Pour Série/sem, comparer uniquement deux semaines civiles complètes consécutives avec des données. Signaler une semaine partielle ou une référence absente.

Une valeur par séance calculable. « Série/sem » reporte à chaque séance le nombre total de séries efficaces de son exercice du lundi au dimanche dans la fenêtre. Les valeurs manquantes sont représentées par un tiret sans faux point à zéro. La fiche indépendante conserve son mois glissant de 30 jours et ses quatre périodes.

## Analyse de séance v71

Depuis la v96, le bilan et son icône retiennent les mêmes séries efficaces que les Statistiques, y compris les séries faites sans RPE. Ce filtre précède tous les calculs, y compris les records et les maxima historiques du bilan. Les volumes en kg et lb restent séparés.

Les records de charge, de 1RM et de répétitions à charge identique utilisent toutes les séances strictement antérieures pour le même exercice, la même catégorie et la même unité. Le bilan exige une référence mesurée, y compris pour les répétitions à une charge nouvelle. L’éditeur garde ses médailles habituelles. La première séance établit une référence.

Pour chaque variante, renuméroter les séries efficaces à partir de 1 dans l’ordre de saisie, en continu sur les passages répétés. La progression compare les séries de même rang utile de la dernière séance contenant une série efficace de cet exercice avec la même symétrie, quels que soient les lieux. Depuis la v98, les types effectifs doivent correspondre uniquement si les deux sont renseignés. Le type de l’exercice a priorité sur celui de la séance. La date compatible la plus récente prime, même si le type manque. À date égale, préférer le même type. Charge ou répétitions doivent augmenter sans diminution de l’autre. Appliquer la règle inverse pour un recul. Une charge en hausse avec moins de répétitions ou une absence de données comparables ne donne aucun verdict. Une hausse et une baisse sur des rangs distincts donnent un résultat mixte. L’évolution de l’effort utilise la moyenne des écarts de RPE moyen des exercices comparables renseignés des deux côtés.
