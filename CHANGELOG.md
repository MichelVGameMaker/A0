# A0 · Historique des évolutions

Historique synthétique à partir de la refonte récente. Pour chaque livraison, ajouter en tête le changement visible, les parcours touchés et les protections importantes. La version désigne le cache applicatif.

## v102

- Séance et Routine · Les totaux passent au-dessus des séries sur les cartes et dans la saisie. Réps et Poids ont la même largeur. La date de référence en séance est plus compacte.
- Statistiques et Histo · Les intitulés reprennent ceux de Séance. Histo conserve la colonne 1RM et retire la légende finale.

## v101

- Séance et saisie des séries · Un bandeau commun avant l’ajout de série affiche notamment le nombre de séries efficaces et le repos moyen renseigné.
- Histo et Statistiques d’exercice · Les totaux commencent par « Séries » et s’alignent avec les lignes de détail compactes. Histo conserve les estimations ajustées par série en pied de carte.

## v100

- Séance · Choix de la fatigue avant séance de 1 à 10, à côté du lieu et du type.
- Séance et saisie des séries · Le crayon ouvre les informations de l’exercice directement. Les instructions restent visibles et « Commenter » disparaît du menu d’appui long.

## v99

- Statistiques → Muscle · Les exercices sont triés par nombre décroissant de séries efficaces dans chaque rubrique. Les flèches suivent cet ordre.

## v98

- Bilan de séance · Le lieu ne limite plus les comparaisons. Un type d’entraînement absent est compatible avec tous les types.
- Réglages → Application · Update indique la nouvelle version, la version inchangée ou un échec.
- Séance · Le bouton de date occupe 40 % de la largeur de l’écran.

## v97

- Calendrier · Les semaines incomplètes affichent les jours des mois voisins en gris. Ils sont sélectionnables pour une date ou une période, avec les repères de séance habituels.

## v96

- Statistiques, fiche exercice et bilan · Les séries faites sans RPE comptent désormais comme efficaces sur tout l’historique. La moyenne du RPE et le 1RM ajusté utilisent uniquement des valeurs renseignées. Aucune réimportation nécessaire.

## v95

- Statistiques et fiche exercice · La période est centrée sur une seule ligne sous les tags.
- Suppression de séance ou d’exercice · La confirmation reprend la grande poubelle de Reset en rouge atténué.

## v94

- Exercices · Aperçu et choix d’une image depuis le téléphone, la caméra ou un lien HTTPS. Images personnalisées disponibles hors ligne, restauration de l’image native et sauvegarde ZIP avec réimport des anciens JSON.

## v93

- Réglages → Application · Le numéro de version apparaît au-dessus des boutons, y compris hors ligne.

## v92

- Ajouter une routine · Titre « Valeurs pour les séries ajoutées » avant les trois choix.
- Exercice · Trois muscles secondaires par ligne. Les tags multi alignent case et libellé à gauche.
- Lexique français partagé pour les muscles et leurs groupes dans les fiches, listes, filtres et statistiques. Conservation des identifiants.

## v91

- Application et galerie · Styles communs pour les listes, boutons radio, cases et tags. La pastille des tags mono se déplace aussi en grille. Les tags multi affichent une case à gauche. Les muscles secondaires passent sur deux colonnes.
- Ajouter une routine · Trois libellés courts. Le choix précédent reprend les séries de la dernière séance de chaque exercice.
- Modales · Le focus initial laisse le premier bouton au repos et préserve la navigation au clavier.

## v90

- Ajouter une routine · Les radios restent à gauche, centrés sur les libellés multilignes. La galerie Boutons et saisie reprend les trois descriptions de la modale.

## v89

- Design System · Suppression du clignotement en fin de déplacement des tags mono. Le fond et le filet restent visibles à l’arrivée.

## v88

- Design System · Listes blanches avec ronds gris clair au repos, sans soulignement. Après fermeture, le sélecteur conserve uniquement le contour turquoise au focus.

## v87

- Design System uniquement · Regroupement des radios, cases à gauche des tags multi et disque à gauche des options de sélecteur. La pastille des tags mono suit le rebond de 220 ms, y compris en grille.

## v86

- Tags, dates et options sélectionnées sur fond turquoise clair avec filet de 1 px. Onglets et navigation active sur fond emphase. Contour unique de 2 px pour les champs actifs et les sélecteurs ouverts.
- Design System · La rubrique Sélection et navigation conserve les onglets, le calendrier et la barre basse. Les tags restent dans Boutons et saisie.

## v85

- Calendrier partagé · Toucher l’année au-dessus des mois permet de parcourir les années par groupes de douze. La sélection des jours et des périodes reste indépendante de la navigation.
- Design System · La galerie ouvre directement la comparaison sur « Proposition ». Les styles expérimentaux restent limités aux exemples.

## v84

- Design System · Comparaison interactive des styles de sélection et de navigation dans la galerie uniquement. Les écrans de l’application conservent leur présentation.

## v83

[Tags mono](docs/design-system.md#tags-à-choix-unique) · Choix arrondis sur fond gris commun, en ligne et en grille. La symétrie et la vibration proposent deux choix explicites. Le mésocycle, la durée de planning et les années de partage utilisent le même composant. Galerie actualisée.

## v82

Update et Reset · Illustrations centrées entre le message et les boutons. Séance · Les listes du commentaire d’exercice portent directement leur libellé et conservent le type hérité.

## v81

Les illustrations Update et Reset passent à demi-taille. Les [champs de texte](docs/design-system.md#hauteur-des-zones-de-texte) des routines, séances et exercices suivent la hauteur disponible dans la modale.

## v80

Réglages · Trait des grandes illustrations Update et Reset triplé, de 6 à 18 px.

## v79

Réglages · Reset en dernier avec deux confirmations, illustrations Lucide pour Update et Reset. Les cartes RPE, vibration et synchronisation ouvrent des modales. [Plans et routines](docs/architecture.md#transfert-de-plans-et-de-routines) passent dans Données, les commandes FitHero dans Admin.

## v78

Séances · L’import conserve le jour du fichier sans conversion des anciennes dates. Histo sélectionne et rouvre la carte correspondant au jour demandé depuis Stats. Voir [Jour de séance](docs/architecture.md#jour-de-séance).

## v77

Séances · Suppression du recalcul automatique des dates à l’ouverture. Le [traitement des anciennes dates](docs/architecture.md#jour-de-séance) reste disponible lors d’un import explicite.

## v76

Séances · Le calendrier, les flèches, les onglets, les historiques et les graphiques utilisent le jour local. [Migration des anciens minuits UTC](docs/architecture.md#jour-de-séance) à l’ouverture et à l’import, sans modifier les heures des séries.

## v75

Séance → Analyse compare les séries efficaces dans leur ordre après filtrage du RPE. Les échauffements et les séries sans RPE sont exclus des comparaisons, des records et de l’icône du bilan. La saisie reste intacte.

## v74

Dans Séance, Analyse se trouve sur la ligne des commentaires, juste avant « … ». L’icône conserve son indication du bilan.

## v73

Séance ouvre désormais Analyse en un geste à gauche de la date. L’icône indique les records ou la tendance des séries comparables. L’action quitte le menu « … » et reste désactivée pour les jours futurs.

## v72

Dans Séance → Analyse, les exercices apparaissent par nombre décroissant de records, puis par meilleure progression relative sur un record. Les égalités conservent l’ordre de la séance.

## v71

Séance → … → Analyse ouvre un bilan local des séries efficaces, du volume, du RPE et des records. Les cartes dépliables distinguent les records historiques de la progression à rang identique face à la dernière séance comparable. Les nouveaux exercices restent sans record. Galerie et tests actualisés.

## v70

Volume et Muscle affichent le réalisé, la moyenne par semaine et l’objectif de période sur trois colonnes. Les graphiques d’exercice démarrent à gauche et adaptent leur marge aux graduations. Le résumé compare la valeur sélectionnée à la mesure précédente disponible. Les séries hebdomadaires se comparent entre semaines complètes consécutives. Galerie Graphiques et tests actualisés.

## v69

« Fait » déclenche à nouveau l’emphase et la vibration sur appareil compatible après la normalisation des données. Une coche et un contour restent visibles pendant 900 ms. « Prévu » actualise uniquement la ligne concernée, sans reconstruire la grille ni réinitialiser l’historique.

## v68

Le passage à « Fait » souligne la série pendant 440 ms avec un contour turquoise et un rebond plus marqué. Sur les appareils compatibles, une impulsion de 45 ms se désactive dans Réglages → Préférences. L’alerte de fin de repos reste indépendante.

## v67

La séance affiche toutes ses cartes ensemble et partage leurs lectures d’historique. Les modales grandissent avec un impact amorti. La nouvelle série se déplie et le passage à « Fait » souligne brièvement la ligne. Le mode de mouvement réduit conserve un affichage immédiat.

## v66

Coach regroupe Bilan, Santé, Semaine et Questionnaire. Les comparaisons détaillées restent dans Statistiques. Les nouveaux bilans affichent décisions, cycle, objectifs et journées dépliables avec les séries locales correspondantes. Les anciens fichiers restent lisibles. Marche et cardio hors marche sont facultatifs dans le questionnaire et consultables dans Santé.

## v65

Coach → Questionnaire affiche chaque note sur deux lignes de six puis cinq touches identiques. Sommeil et fatigue sont directement accessibles. La grille Douleurs ouvre une fiche par zone avec navigation par flèches. Disponibilités et commentaire partagent le même dialogue. Les changements restent dans le brouillon jusqu’à la synchronisation.

## v64

Coach → Questionnaire permet de préparer le point du dimanche, de reprendre un brouillon local et de synchroniser les réponses validées dans A0-Data. Les choix de la semaine précédente sont proposés et les anciens questionnaires restent consultables. La mise à jour vérifie la révision GitHub et exige confirmation pour remplacer une réponse.

## v63

Statistiques affiche les dates et les objectifs chiffrés. Le réalisé et les moyennes excluent les jours futurs, l’objectif couvre toute la période. Les séries et séries par semaine suivent le seuil RPE, y compris dans la fiche et le Coach. Les graphiques de séances et de séries utilisent des barres. Suppression du raccourci Tous les exercices et de la liste Performance. Les fiches et les séries détaillées restent accessibles.

## v62

Dans « Boutons et saisie », un exemple de choix unique entre quatre tags complète le choix multiple. La semaine et le calendrier appliquent la nouvelle date avant le chargement de séance pour éviter le flash de fin de rebond.

## v61

La couleur et le contour de sélection démarrent 40 ms après le relâchement et finissent avec le rebond à 220 ms. Les actions différées conservent leur rythme. Le calendrier de période actualise ses jours sur place pour préserver l’animation et les appuis rapprochés.

## v60

Les actions des boutons ordinaires attendent le dernier rebond. Le clavier, le chronomètre, la saisie des dates de période et les gestes système gardent une réponse immédiate. Les listes se déplient avec le même rythme. La galerie regroupe les cases, radios et interrupteurs dans « Boutons et saisie ». Le curseur de l’interrupteur reste visible quand il est activé.

## v59

Calendrier remplace 6 mois après le choix 12 mois. Deux appuis délimitent une période inclusive, puis Confirmer applique le choix. Fermer est à gauche dans les deux modes. Les trois niveaux de Statistiques conservent les dates validées.

## v58

Les cartes Volume adaptent leur hauteur au titre et aux deux lignes de résultats. Volume et Muscle affichent le nombre réalisé, la moyenne hebdomadaire et le pourcentage accompagné d’une jauge. Les objectifs et leurs calculs sont conservés.

## v57

Les commandes restent comprimées pendant l’appui. La chute et les deux rebonds amortis démarrent au relâchement. Sortir de la cible annule le geste sans secousse.

## v56

L’effet « impact fonte » comprime les commandes dès l’appui, maintient la pression et revient à la taille initiale au relâchement. Trois intensités distinguent les actions principales, la navigation et les champs. Un glissement hors du bouton annule l’action, y compris sur le clavier de séries.

## v55

Le partage s’ouvre dès le clic, avant la lecture des séances. Annuler reste disponible pendant le chargement et une erreur de lecture est signalée. Les dialogues standard, dont l’ajout de routine, placent le focus sur le titre et ignorent les hauteurs d’écran nulles. La compression démarre au clic pour garder la cible immobile pendant le toucher.

## v54

Nom et Instructions partagent le fond blanc en saisie. Le sélecteur reste blanc pendant l’ouverture. Les listes utilisent jusqu’à 90 % de la hauteur visible, sans limite de 12 choix. Les commandes se compriment brièvement à l’appui, sauf si la réduction des animations est activée.

## v53

Les supersets et les listes partagent le carré coché des cases à cocher. Le choix courant garde son fond sans contour. Chaque liste se déplie depuis le champ vers le bas ou vers le haut selon sa position.

## v52

Le sélecteur A0 équipe les listes de séance, exercices, routines, planification, Coach et galerie. Les filtres Matériel et Groupe musculaire partagent le même comportement. Le nombre de cycles utilise aussi cette liste. Les pictogrammes de lieu, de plan et de routine reprennent Lucide. Les clés enregistrées et les actions métier sont conservées.

## v51

La liste recouvre le sélecteur en alignant le bord commun selon la place disponible. L’ouverture passe de 160 à 200 ms. Les listes et les modales reprennent le blanc des en-têtes, avec une légère transparence pour les listes.

## v50

Dans la bibliothèque d’exercices, seul Groupe musculaire passe au sélecteur A0. Matériel reste natif. La liste commune occupe 60 % de la largeur visible et affiche jusqu’à 12 choix sans défilement si la hauteur le permet. Le premier toucher extérieur ferme uniquement la liste, même dans une modale.

## v49

Les dialogues partagent leur ouverture et les confirmations proposent Annuler à gauche. L’annulation bloque les exports. Les listes de modificateurs s’ouvrent au premier plan avec placement adaptatif, coche et icônes facultatives. La navigation distingue le retour à une section du retour intermédiaire. Les informations de séance restent dépliées. L’origine de l’exercice apparaît aussi en édition. « + Série » conserve la saisie et sélectionne les répétitions. « Dernière séance » recherche chaque valeur au même rang dans l’historique avant la dernière série en cours et les valeurs par défaut. « Objectif atteint » conserve le code existant.

## v48

Les pastilles désactivées passent au gris clair, y compris en sélection d’exercices et de routines. Annuler reçoit une croix sur gris soutenu et Supprimer une corbeille sur rouge. Les validations génériques affichent « Confirmer » dans les écrans, dialogues et préférences. Galerie et tests mobiles actualisés. Aucune modification des données.

## v47

Statistiques s’ouvre sur Volume. Une période commune accompagne la navigation vers Muscle puis Exercice. Les graphiques se replient, les semaines filtrent les exercices et les points sélectionnent les séances détaillées. Le seuil RPE se règle dans les préférences. Les séries peu intenses restent consultables et comptent pour les maxima. Les groupes anatomiques et les muscles secondaires sont distingués. La fiche conserve ses objectifs et partage les calculs, les indicateurs et le tracé. Aucun changement de schéma.

## v46

Démarrage et Update conservent la version disponible pendant le téléchargement. Une installation incomplète ne remplace plus le cache actif. En cas d’échec de chargement CSS ou JavaScript, la page se recharge après la prise de contrôle du nouveau service worker. Aucun changement de schéma ni effacement des séances.

## v45

Périodes intégrées dans la carte graphique, dans la fiche exercice et la vue intégrée. Galerie Graphiques et documentation actualisées. Validation automatisée et iOS à réaliser.

## v44

Mutualisation fonctionnelle des tags indicateurs et périodes via `App.TagGroup`, y compris dans les statistiques intégrées. Libellés distincts et accessibles, compatibilité des tags existants, quatre colonnes conservées. Cache synchronisé. Validation mobile et tests automatisés à réaliser.

## v43

Corrections P1 des statistiques : proportions SVG adaptées à la largeur disponible, couleurs de texte et focus conformes, suppression des surcharges de couleur des Tags. Cache synchronisé. Tests automatisés non exécutés sur autorisation explicite ; validation mobile à réaliser.

## Documentation de reprise

[Consignes](AGENTS.md), [charte et composants](docs/design-system.md), [architecture](docs/architecture.md), [parcours](docs/ux-rules.md), [décisions](docs/decisions.md) et [tests](docs/regression-tests.md). Le cache reste en v42 pour cette mise à jour documentaire.

## [v42](https://github.com/MichelVGameMaker/A0/commit/9473685fa1c70a8adf13c6cb0e3f03fa2d879fb5)

Calendrier annuel et mensuel de dimensions identiques. Navigation par période, marqueurs cumulables par mois et fermeture en bas à droite.

## [v41](https://github.com/MichelVGameMaker/A0/commit/e76e45a988d1e45657bfcd43519f0cc12438087a)

Aperçu de séance limité à deux lignes, durée informative et champs multilignes. Actualisation du statut et sélection après navigation, ajout ou suppression. Chronomètre sans série liée simplifié.

## [v40](https://github.com/MichelVGameMaker/A0/commit/7ec535e9a23dc07d581ef1e27413176b8eac2a72)

Barre basse fixe avec défilement réservé, informations de séance repliables, libellés de champs vides et bouton Série mineur dans les éditeurs.

## [v39](https://github.com/MichelVGameMaker/A0/commit/283aa9fd1808b31314494a3036bdf05e2e44b539)

Consolidation de la charte, de la galerie et des contrôles partagés. Sélecteur de valeurs commun et vérifications automatisées.
