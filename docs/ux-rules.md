# A0 · Règles d’interaction

La [charte](design-system.md) porte les dimensions, couleurs et typographies. Ce document précise le comportement attendu lors d’une modification.

## Séances, routines et séries

| Écran | Repos | Historique | Saisie directe par clavier de série |
|---|---|---|---|
| Séance | Oui | Oui | Ouvre l’éditeur de séance |
| Routine | Oui | Non | Ouvre l’éditeur de routine |
| Exercice de séance | Oui | Oui | Oui |
| Exercice de routine | Oui | Non | Oui |

- Sur une carte, préserver les cibles distinctes du titre, des détails, des séries et de l’ajout. Depuis une cellule éditable, conserver le rang et le champ demandé. Ne jamais renommer l’exercice enregistré pour corriger son affichage.
- Afficher les valeurs sans unités dans les lignes. Conserver le même historique sur deux lignes au besoin. Le bouton « Série » est mineur dans les quatre contextes.
- Les informations de séance restent dépliées. Le résumé tronqué conserve le texte intégral dans la modale. La durée reste informative.
- Pour les commentaires et instructions, conserver les retours à la ligne. Tester la réouverture après confirmation et l’abandon sans modification. Ne pas transformer une instruction en lecture seule en champ éditable.

## Clavier et chronomètre

| Geste | Résultat attendu |
|---|---|
| Fait | Statut réalisé visible immédiatement et enregistré, puis chronomètre lié à la série |
| Suivant | Sélection des répétitions de la série suivante en saisie. Préserver l’ordre spécifique des supersets. Un seul geste ne valide jamais deux séries. |
| Ajouter depuis le chronomètre lié | Créer une seule série prévue et sélectionner ses répétitions, y compris après réouverture du chronomètre |
| Déconnecter | Masquer Ajouter et étendre Fermer sur deux lignes |
| Supprimer en édition | Revenir en saisie au même rang, ou au dernier si nécessaire. Si la liste est vide, fermer le clavier. |
| Fermer | Depuis une saisie ouverte par Séance ou Routine, revenir à l’appelant. Depuis le chronomètre autonome, fermer le panneau. Le geste ne doit pas atteindre la barre sous le clavier. |

Conserver les quatre groupes d’ajustement dans le clavier. Les actions dépendent du mode et du contexte. Éviter de filtrer les sélections programmatiques en bloquant les clics tactiles parasites.

Dans Réglages → Préférences, « Vibration sur ‹ Fait › » est activée par défaut si le navigateur expose la vibration. Le choix reste local et indépendant de l’alerte de fin de repos. Un navigateur incompatible affiche les deux tags indisponibles. La vibration et la symétrie utilisent les [tags mono à deux choix](design-system.md#tags-à-choix-unique). Seule la transition de prévue à réalisée déclenche l’impulsion.

## Ajout et valeurs de série

Dans les deux éditeurs, « + Série » fait partie de la saisie. Préserver le clavier et sélectionner les répétitions de la nouvelle ligne. Pour chaque champ réglé sur « Dernière séance », chercher la série de même rang du même exercice avant la date travaillée, du plus récent au plus ancien. Une valeur nulle ou absente poursuit la recherche, zéro est valide. À défaut, prendre le champ de la dernière série en cours puis la préférence par défaut. Les autres sources restent indépendantes. Le code de motif `reps_reached` s’affiche « Objectif atteint ».

## Navigation et calendrier

Le bouton central annonce la destination quand le retour rejoint une racine. Exemple en Statistiques, Exercice → Muscle affiche la flèche et Muscle → Volume le graphique. À gauche, le menu reste identique.

Annuler, Échap et la fermeture extérieure interrompent les confirmations, notamment avant tout téléchargement de séances ou de bibliothèque.


Réserver la place de la barre basse et la zone sûre iOS. Le clavier prend le relais quand il est visible. Le bouton Retour reste désactivé sans destination.

Le titre mensuel ouvre les douze mois. Toucher ensuite l’année ouvre la grille des années. Les flèches et le balayage avancent ou reculent d’un mois, d’un an ou de douze ans selon la vue. Choisir une année ouvre ses mois sans valider la date ni modifier une période en cours. Choisir un mois affiche ses jours sans valider une date. Fermer sans toucher un jour conserve la sélection. Distinguer période consultée, date choisie et aujourd’hui. Garder les marqueurs indépendants dans la vue annuelle. Vérifier les limites de mois en heure locale et préserver les clés déjà enregistrées.

## Statistiques

L’entrée ouvre Volume. Toucher une ligne descend vers Muscle puis Exercice. Toucher le titre ou Retour restaure le niveau parent et sa position. Au niveau Muscle, chaque rubrique (principal et secondaire) classe les exercices par nombre décroissant de séries efficaces sur la période ou la semaine sélectionnée. À égalité, conserver l’ordre initial. Les flèches suivent les lignes disponibles, sans boucle. La fiche exercice reste accessible depuis la bibliothèque.

Les dates sont visibles pour chaque choix. La semaine va du lundi au dimanche et le mois couvre le mois civil entier. La période commune propose semaine et mois en cours, puis 28, 91 et 365 jours, aujourd’hui compris, puis Calendrier. Une ancienne préférence de six mois revient à Sem. La fiche Exercice propose 1, 3 et 12 mois puis Calendrier.

Dans Calendrier, choisir deux jours dans un ordre quelconque. Les deux bornes sont incluses. Deux appuis sur le même jour sélectionnent ce seul jour. Le troisième appui recommence la sélection. Les changements de mois et d’année conservent le choix en cours. Seul Confirmer applique la période. Fermer et Échap conservent la période initiale et la date de Séance. La semaine choisie sur le graphique filtre seulement la liste Muscle et son ordre de navigation. Effacer, changer de période ou de muscle l’annule.

Dans Exercice, le résumé suit la séance sélectionnée ou la dernière mesure disponible. La comparaison indique la date de référence. La première mesure se place à gauche, même seule. L’espace des dates futures reste vide. Toucher une séance, sa barre ou son point la place en tête et ouvre ses séries. Retoucher ou désélectionner rétablit l’ordre antéchronologique. Le chevron gère les ouvertures manuelles indépendamment. Conserver la sélection au changement de KPI et au repli. Au changement de période, retirer uniquement les séances sorties de la fenêtre. Un exercice sans séance garde un retour explicite. Changer d’exercice annule sélection et ouvertures.

Le repli laisse la synthèse visible aux deux niveaux. Seul Exercice conserve les tags de KPI repliés car ils pilotent la liste.

## Coach · Questionnaire

Le sommeil et la fatigue se saisissent directement. Ouvrir Douleurs pour voir les huit zones sur deux colonnes. Les flèches parcourent les fiches sans boucler. « Toutes les zones » revient à la grille. Les tags des circonstances acceptent plusieurs contextes, avec un seul degré par type de geste. La fermeture conserve les changements locaux. Seul « Valider et synchroniser » envoie le questionnaire.

## Séance · Analyse

Sur la ligne des commentaires de Séance, juste avant « … », Analyse ouvre directement le bilan local. Un trophée signale au moins un record. Sinon, une flèche monte si au moins une série comparable progresse sans aucun recul sur la séance, ou descend dans le cas inverse. Le graphique indique un résultat mixte, stable, sans référence ou une séance vide. Le nom accessible précise le résultat et le nombre de records le cas échéant. Les jours futurs sont désactivés. Le bilan distingue absence de séries efficaces, première séance et absence de référence comparable. Déplier chaque exercice indépendamment pour lire la date de référence, les indicateurs et les séries de même rang efficace. La première série efficace (faite sans RPE ou atteignant le seuil) est comparée à la première série efficace de la séance comparable précédente. Ignorer les séances sans série efficace pour cet exercice. Les flèches indiquent la variation. Fermer ramène à la séance sans modification.

Les cartes du bilan sont classées par nombre de records décroissant. À nombre égal, le plus grand gain relatif sur un record passe en premier (nouvelle valeur divisée par l’ancien record, moins un). À égalité ou sans record, conserver l’ordre de la séance. Le tri ne modifie ni la séance enregistrée ni sa conclusion.

## Réglages et confirmations

Dans Préférences, ouvrir la carte du seuil RPE ou de la vibration, modifier puis confirmer. Annuler laisse la valeur enregistrée intacte. Dans Données, la carte Synchronisation GitHub indique l’état. Les actions de sa modale sont immédiates, Fermer ne les annule pas.

Dans Application, Reset vient après Admin. Continuer ouvre une seconde confirmation. Seul « Tout effacer » déclenche l’effacement local. Update conserve une confirmation unique. Voir aussi les [transferts de plans et de routines](architecture.md#transfert-de-plans-et-de-routines).

Sur la carte de séance et dans l’onglet de saisie des séries, le crayon ouvre directement « Instructions et commentaire d’exercice ». L’appui long conserve les actions d’organisation. Le crayon donne aussi accès aux consignes de routine en lecture seule. Dans cette modale, les sélecteurs partagés avec la séance affichent « Motif d’arrêt » et « Type d’exercice » dans leur première option. Si le type est hérité de la séance, cette option précise la valeur héritée. Elle ne crée aucune dérogation sur l’exercice.
