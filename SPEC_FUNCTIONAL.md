# A0 — Spécification fonctionnelle : révision du 20 décembre 2026

Ce document formalise les règles modifiées après la relecture de la spécification initiale. Il remplace les passages de celle-ci portant les identifiants cités ci-dessous. Les autres règles de la spécification initiale restent inchangées. Base de code relue : `main` au commit `ce3e9e7080388d125abc9e88f8356a68068ee482`.

## Boîtes de dialogue standard

Les dialogues « Valeurs par défaut d’une série », « Durée d’une répétition », « Valeurs d’une nouvelle série », « Update », « Commentaire de séance », « Instructions de routine », « Instructions et commentaire d’exercice » (séance et routine) et « Objectif » (exercice et volume) utilisent le même composant technique et le même style : boîte centrée, largeur 92 % de l’écran (maximum 520 px), hauteur 85 % de la zone visible (maximum 640 px), en-tête et pied fixes, contenu défilant. Aucun bouton de fermeture dans l’en-tête. Le pied comporte deux boutons de même largeur : Annuler à gauche, Confirmer à droite. Annuler, Échap et clic extérieur ferment sans enregistrer. La validation enregistre seulement après contrôle des champs ; une erreur de sauvegarde laisse la boîte ouverte. Le clavier custom reste intégré au contenu défilant. Les alertes à action unique et les confirmations destructives peuvent conserver leur libellé spécifique ; les menus contextuels, calendriers et minuteries ne sont pas concernés.

## Dialogue Commentaires de séance

- Les instructions globales affichées sont celles des routines effectivement ajoutées à la séance (identifiants des routines associés aux exercices présents).
- Si aucune routine n'a été ajoutée, afficher celles des routines planifiées pour la date sélectionnée.
- Une routine ajoutée sans instruction ne déclenche pas le retour aux routines planifiées. Les instructions globales sont en lecture seule ; les commentaires de séance restent distincts et éditables.
- Si plusieurs routines sont concernées, afficher les instructions non vides avec le nom de la routine.

## Actions de séance

**SACT-10 — Générer une routine à partir d'une séance.** Générer les exercices et les séries selon les règles de conversion existantes. Reconstruire explicitement les supersets en associant leurs exercices de séance aux nouveaux identifiants de mouvements de routine, conserver leur couleur et ignorer tout groupe dont il reste moins de deux membres.

## 11.1 — Duplication d'un exercice dans la séance ou dans la routine

La duplication du même exercice est interdite. L'action « Dupliquer vers un autre exercice » ouvre la bibliothèque en mode ajout, avec sélection d'un seul exercice différent. Les exercices déjà présents sont exclus. L'exercice retenu est inséré immédiatement après l'original et reçoit ses valeurs de séries (répétitions, charge, RPE, repos). Une série de séance ainsi créée est prévue, non faite : aucun record ni réalisation n'est transféré. L'original reste inchangé. La duplication d'une routine entière reste autorisée.

**ACT-10 — Remplacement.** Le remplacement ouvre la sélection d'un seul exercice. Les exercices déjà présents sont exclus. Si un identifiant présent est néanmoins transmis, l'action n'a aucun effet ; ni les séries ni les données de l'exercice initial ne sont modifiées.

## EXS — Valeurs des nouvelles séries

**EXS-20 — Valeurs d'une nouvelle série.** L'écran présente quatre blocs de préférences indépendantes : Répétitions, Charge, RPE et Temps de repos. Chaque bloc propose trois choix exclusifs :

- Dernière série : dernière série du même exercice le même jour ou, si absente, dans une séance précédente.
- Dernière séance : série à la même position du même exercice dans la séance précédente.
- Valeur par défaut : valeur du champ enregistrée dans les préférences.

Afficher les trois définitions une seule fois sous les blocs. Lorsqu'une source ne fournit pas de valeur pour un champ, employer la valeur par défaut de ce champ. Les réglages antérieurs sont conservés par migration : le choix ancien est appliqué aux répétitions, à la charge et au RPE ; le choix de repos est dérivé de l'ancien réglage de repos.

**EXS-21 — Valeurs par défaut d'une série.** Ce réglage remplace « Durée de repos ». Une ligne reprend les proportions, tailles et styles des cellules de l'éditeur de séries de séance, sans numéro initial ni historique final. Elle affiche répétitions, charge, RPE et repos (deux champs minutes et secondes). Valeurs à l'installation : 10 répétitions, 20 kg, RPE 8, 1 min 30 s.

La saisie réutilise le clavier custom avec les steppers et les validations habituelles (répétitions entières non négatives, charge décimale non négative, RPE entre 5 et 10 par pas de 0,5, minutes non négatives et secondes 0–59). Les cellules ouvrent le mode de saisie ; aucun bouton de changement de mode. « Défaut » remet les quatre champs aux valeurs d'installation. « Confirmer » sur le clavier confirme les valeurs saisies et ferme le clavier ; « fermer » ferme le clavier sans fermer la fenêtre. Le clavier est affiché à l’intérieur du contenu défilant de la boîte de dialogue, sous la ligne de série. Les boutons Annuler et Confirmer du pied standard annulent ou enregistrent les préférences ; le bouton Confirmer du clavier ne ferme que le clavier. Le réglage « Durée d’une répétition » utilise également ce composant standard.

**EXS-22 — Application.** Toutes les créations manuelles de séries (carte de séance, écran d'exécution de séance, carte de routine et écran d'édition d'un mouvement de routine) utilisent les quatre préférences indépendantes. Les séries explicitement importées d'une routine et les séries copiées d'un autre exercice conservent leurs données source, conformément à leurs modes de création. Les séries déjà enregistrées ne sont pas modifiées par un changement des préférences.

## MED — Médailles

**MED-01 — Record général.** Comparer les séries faites de la séance avec l'historique fait antérieur. Attribuer chaque catégorie de record général à la meilleure série de la séance qui dépasse le précédent record : meilleure charge, meilleur 1RM, meilleur nombre de répétitions admissible à charge identique. Un record n'est plus réservé à la première série qui dépasse le record historique. En cas d'égalité, la première meilleure série est retenue. Mettre à jour les médailles de toutes les lignes lorsque les performances évoluent.

## ECOM — Commentaires d'exercice

**ECOM-04 — Annulation.** Annuler ferme le dialogue sans enregistrer et restaure le contenu initial lors de sa réouverture, y compris les commentaires, la symétrie, le motif d'arrêt et le type d'exercice. Confirmer est l'action de validation ; le clic extérieur et Échap annulent également.

## Supersets

Un superset doit contenir au moins deux exercices distincts présents dans la séance ou la routine. Un groupe réduit à un seul exercice n'est pas enregistré et disparaît si son autre membre est supprimé. Les références aux exercices sont reconstruites lors de la génération d'une routine à partir d'une séance ; la duplication d'une routine entière conserve également ses supersets.

## DEF — Bibliothèque des exercices

**DEF-01 — Conversion.** L'action Convertir est réservée à un exercice importé identifié comme non résolu dans le mapping FitHero. Elle est masquée/désactivée dans les autres cas et ne peut pas être exécutée pour un exercice non admissible.

**DEF-05 — Réinitialisation.** Un exercice natif modifié dispose d'une action « Réinitialiser » à la place de Supprimer. Après confirmation, elle retire uniquement sa surcharge et rétablit la version native. Les exercices natifs non modifiés n'ont pas d'action de suppression.

**EED-11 — Renommage.** Modifier le nom d'un exercice répercute le nouveau nom dans toutes les séances et routines existantes qui le référencent par identifiant, sans modifier leurs valeurs de séries. La réinitialisation d'un nom natif répercute également le nom restauré.

## ADD — Ajout de routine et calcul des charges

Le calcul des charges à partir du RPE, lors de l'ajout d'une routine ou de l'action de préremplissage des séries prévues, ne sélectionne que les séries au statut fait, selon les critères RPE existants.

**ADD-22 — Arrondis des modificateurs.** Pour un pourcentage positif, arrondir les répétitions à l'entier supérieur et la charge au demi-kilogramme supérieur. Pour un pourcentage négatif, arrondir à l'entier inférieur et au demi-kilogramme inférieur. Une valeur déjà sur la grille reste inchangée. Un modificateur nul ne change pas la valeur.

Exemples : 10 répétitions +2,5 % = 11 ; −2,5 % = 9. 21 kg +2,5 % = 22 kg ; −2,5 % = 20 kg.

## Plans

La suppression d'un plan ouvre une boîte de dialogue de confirmation avant écriture. L'annulation laisse le plan intact.

## RLI — Liste des routines

- **RLI-02** : recherche par nom de la routine, insensible à la casse et aux accents.
- **RLI-03** : filtrage du groupe musculaire principal des exercices de la routine.
- **RLI-04** : filtrage du type d'entraînement réellement enregistré : Force, Hypertrophie, Endurance, Technique, Activation, Mobilité, Rééducation, Récupération.
- **RLI-05** : chaque carte affiche l'icône, le nom et les informations de contenu ; le lieu et le type sont affichés s'ils sont renseignés.
- Les filtres se combinent. Les deux listes (Planning > Routines et sélecteur de routines) partagent la logique de filtrage.
