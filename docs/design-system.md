# A0 · Design System v1.1

**Statut — déploiement des composants partagés, cache v93.** Le catalogue est accessible dans Réglages → Développement → Design System. Les exemples sont locaux, fictifs et réinitialisés à chaque ouverture.
La rubrique « Sélection et navigation » réunit les onglets, le calendrier et la navigation basse. Les tags et les champs sont dans « Boutons et saisie ».

## Choix partagés · v91

Dans l’application et la galerie « Boutons et saisie », les radios et les tags mono partagent un fond gris par groupe. Les cases et les tags multi gardent des surfaces indépendantes. Les cases et disques blancs passent au turquoise avec coche ou anneau blanc. Les sélecteurs reprennent le disque à gauche, avec un filet turquoise de 1 px sur le choix courant. Dans la liste blanche, les disques au repos sont gris clair. Au clavier, le fond gris indique le parcours des options non sélectionnées. Aucun libellé n’est souligné. Au retour du focus, le sélecteur conserve uniquement le contour turquoise.

Seule la pastille des tags mono se déplace. Le module `components/controls.js` utilise la prévisualisation `data-release` et appelle `playRebound` sur un fond décoratif temporaire, sans modifier la valeur du groupe. Le fond et le filet du tag prennent immédiatement le relais à l’arrivée de la pastille, même si le bouton termine son rebond plus tard. Seule la couleur du texte reste en transition pendant ce relais. Tester la diagonale sur Note, le déplacement horizontal sur Matériel et la réduction des animations.

## Répertoire de composants

Choisir selon le geste attendu. Reprendre ensemble la présentation, la sémantique et le comportement. Les noms ci-dessous sont relatifs à `App.components` sauf mention contraire. Vérifier les signatures dans le module avant de coder.

| Besoin | À reprendre | Exemple à consulter |
|---|---|---|
| Action ordinaire, ajout ou confirmation | `.btn` avec `.major`, `.minor` ou `.danger`. Ajouter `.btn-add` pour un ajout ou `controls.actionBadge` pour Confirmer, Annuler et Supprimer. Largeur indépendante. | `index.html`, `components/confirm-dialog.js` |
| Icône seule, retour, détails | `.btn.icon-action`, `A0Icons.icon` et nom accessible | `#execBack`, `#sessionAnalysis` (icône et nom selon le [bilan](ux-rules.md#séance--analyse)) |
| Liste de choix simple | `controls.bindSelect` raccorde le champ à `controls.metricControl`. | Bibliothèques, lieu de séance, Coach |
| Valeur ouvrant une liste | `controls.metricControl` avec libellé, valeurs, format et sélection fournis par l’écran | `ui-meso.js`, `ui-progression.js` |
| Déplier une carte | `controls.disclosure` sur l’en-tête entier. L’écran pilote l’ouverture du panneau et actualise l’état. | `ui-meso.js` |
| Choix de matériel, de muscles, d’indicateur ou de période | `App.TagGroup` en mode `mono` ou `multi` | `ui-exercise-edit.js`, `ui-stats.js` (y compris vue intégrée) |
| Carte, titre, cibles des séries | `listCard.createStructure`, `exerciseTitle`, `bindSetAreaFallback` selon le rôle | `ui-exercises-list.js`, `ui-session.js` |
| Ligne et historique | `setRow.card`, `setRow.editor`, `setRow.history`. Le rendu éditeur fournit la structure, puis l’écran raccorde les champs. | `ui-session.js`, `ui-session-execution-edit.js` |
| Saisie et ajustements | `createInlineSetEditor`, clavier partagé via `createInlineKeyboard`, `controls.editKey` | Les deux fichiers `ui-*-execution-edit.js` |
| Groupe de superset | `controls.superset` et `controls.palette` | Éditeurs de séance et de routine |
| Saisie en dialogue | `modalDialog.bind` une fois puis `modalDialog.open`. Utiliser `textarea.input` pour le texte long. | `components/modal-dialog.js`, `ui-session.js` |
| Confirmation simple | `confirmDialog.confirm` et libellé explicite pour une destruction | `components/confirm-dialog.js` |
| Choisir une date | `App.openCalendarPicker` avec `selectedDate`, `resetMonth` si nécessaire et `onSelect` | `ui-month-calendar.js` |

### Exemple de décision

Pour régler un pourcentage depuis une nouvelle carte, reprendre `controls.metricControl` de Mésocycle. L’écran fournit les options et enregistre la valeur. Le sélecteur conserve son chevron, la gestion du menu, la fermeture par Échap et l’état modifié. Si un format supplémentaire suffit, utiliser `format`. Une nouvelle classe de petit bouton et un second menu seraient des doublons.

Pour un nouveau commentaire, reprendre le dialogue de séance, son cycle d’ouverture et sa zone multiligne. Conserver la validation métier dans l’écran. Tester aussi le commentaire de séance si le dialogue commun évolue.

## Séance et routine

- Préparer les cartes et leurs historiques hors écran, puis remplacer la liste en une seule opération. Seul le rendu correspondant à la dernière date demandée peut être affiché. Les cartes partagent les mêmes séances de référence pendant ce rendu et affichent la dernière occurrence disponible. Les calculs de records et de médailles restent dans l’éditeur.
- `controls.playRebound` mutualise la chute, l’impact et les rebonds amortis sur 220 ms. `modalDialog.show` agrandit la modale depuis 83 % de sa largeur et 70 % de sa hauteur, en conservant son centrage. Le sélecteur conserve son ouverture ancrée. La réduction des animations désactive ces effets.
- Appeler `setRow.added` uniquement après ajout explicite, sur la nouvelle ligne de séance ou de routine. `setRow.completed` souligne une seule fois le passage de prévue à réalisée. Le rebond de 440 ms est accompagné d’un contour turquoise et d’une coche à la place du numéro pendant 900 ms. Ces repères passent devant les cellules et laissent les valeurs lisibles. Avec la réduction des animations, seul le repère statique temporaire reste visible. La vibration de 45 ms est indépendante du mouvement et désactivée pour l’aperçu de la galerie. Les deux effets laissent le clavier et le chronomètre disponibles. Dans la galerie, essayer « Série » sur la carte et passer de « Prévues » à « Réalisées » pour voir l’emphase sur la première ligne.

- Le calendrier et les informations de séance restent dépliés. Sous la semaine, les sélecteurs Lieu, Type et Fatigue se partagent la largeur utile selon les proportions 40 %, 40 % et 20 %. La ligne de commentaires suit.
- « + Série » reste mineur dans les cartes et les deux éditeurs. Les indicateurs sous les séries gagnent 2 px avec la suppression de leur marge supérieure négative.
- La durée de séance est une information statique. Le commentaire est limité à deux lignes dans l’aperçu. Les champs de commentaire et d’instructions respectent les sauts de ligne et leur nombre de lignes visible.
- « Fait » et « Prévu » utilisent `setRow.setStatus` sur la ligne existante. Après sauvegarde, vérifier la date et les identifiants de l’exercice et de la série, car la normalisation renouvelle les objets. « Suivant » et « Ajouter » sélectionnent les répétitions de la série cible. Sans série liée, « Fermer » occupe les deux lignes du chronomètre.
- Après suppression en mode édition, reprendre la saisie au même rang ou au dernier rang disponible. Fermer le clavier si la liste est vide.

## Calendrier

La grille complète chaque semaine entamée du lundi au dimanche, sans ajouter de semaine entière. Les jours voisins utilisent la même case interactive sur fond `--surface-card`, en gris `--ink-indication` et graisse normale. Conserver les repères de séance et du jour courant. La sélection et la période gardent leur style habituel. Le nom accessible précise la date complète.

Le titre du mois ouvre une grille de douze mois sur deux colonnes. Un appui sur l’année affiche douze années sur la même grille, dont cinq avant l’année consultée. Choisir une année ouvre ses mois. Les trois vues ont six rangées et le même pied avec « Fermer » en bouton mineur sur la moitié gauche. En mode période, « Confirmer » occupe la moitié droite et reste désactivé avant le deuxième choix. Les flèches et le balayage suivent la période affichée. En mode normal, seul le choix du jour valide la date. En mode période, les bornes reprennent le style sélectionné et les jours intermédiaires son fond avec un texte turquoise foncé. La sélection et le triangle du jour courant sont indépendants. Les ronds plein et vide peuvent coexister dans un mois ou une année qui contient des séances réalisées et prévues.

## Objectif

Pendant une séance, identifier l’exercice, lire les valeurs et agir d’une main. Mettre les répétitions, la charge et le RPE au premier plan. Garder l’historique lisible et les actions secondaires discrètes. Préserver les noms et données métier.

## Couleurs

| Rôle | Valeur |
|---|---|
| Page / carte / bord de carte | #F4F4F4 / #FFFFFF / #E2E2E2 |
| Contrôle / bord de contrôle | #E8E8E8 / #D4D4D4 |
| Accent / accent foncé / sélection | #02CCBA / #006F66 / #E6FAF8 |
| Texte principal / secondaire | #000000 / #515151 |
| Indication / désactivé | #686868 / #999999 |
| Danger / alerte | #8B0000 / #F5A623 |

Texte noir sur turquoise ou fond sélectionné. Réserver le turquoise clair aux surfaces et contours. Sur fond clair, utiliser l’accent foncé pour un texte coloré et le focus clavier. Doubler les indices de couleur par une forme, une graisse, une coche ou un libellé. Les palettes RPE et supersets restent indépendantes.

## Typographie

Police système de l’appareil. Chiffres tabulaires dans les séries, indicateurs, chronomètre et steppers. Les valeurs sont exprimées en pixels CSS.

| Rôle | Taille | Graisse | Encre |
|---|---:|---:|---|
| Titre d’écran | 19 | 700 | principale |
| Titre de modale | 18 | 700 | principale |
| Titre de carte | 17 | 600 | principale |
| Onglet actif / inactif | 15 | 600 / 500 | principale / secondaire |
| Série réalisée / prévue | 16 | 600 / 500 | principale / secondaire |
| Repos | 15 | 500 | principale |
| Numéro réalisé / prévu | 14 | 600 / 500 | secondaire |
| Historique, libellé | 13 | 500 | secondaire |
| Indicateur de synthèse | 13 | 600 | secondaire |
| Bouton, stepper | 15 | 600 | principale ou danger |
| Filtre, saisie | 16 | 500 | principale |
| Tag actif / inactif | 15 | 600 / 500 | principale / secondaire |
| Texte complémentaire | 13 | 400 | secondaire |
| Clavier numérique | 20 | 700 | principale |

## Géométrie

- Hauteur tactile standard 44 px, surface visible 42 px bordure comprise. Réserver 1 px en haut et en bas dans la cible tactile. Entre séries, chaque moitié des 2 px d’espace appartient à la ligne voisine.
- Icône seule dans une cible minimale de 44 × 44 px. Lucide embarqué, 20 px, trait constant 2 px. Pastille Ajouter 20 px, plus blanc sur turquoise dans un bouton mineur, turquoise sur noir dans un majeur.
- Rayons de 6 px pour les cellules, 10 pour les contrôles, 12 pour les cartes et 16 pour les modales. Onglets ovales et navigation basse circulaire.
- Échelle d’espacement de 2, 4, 6, 8, 12, 16 et 24 px. Employer 6 entre contrôles, 12 dans les cartes, 16 entre sections et 24 entre grands ensembles. Les grilles de séries peuvent conserver leurs marges compactes.
- Bordure normale 1 px. Sélection sur fond turquoise clair avec filet turquoise de 1 px. Saisie active et sélecteur ouvert sur fond blanc avec contour turquoise de 2 px sans déplacement. Ombre de carte interactive ou navigable décalée de 2 px vers le bas, flou 6 px, noir à 8 %.

## Composants et états

| Composant | Règle |
|---|---|
| Majeur | Action prioritaire, fond et bord turquoise, texte noir. Exemples — Confirmer, Exercice, Routine. |
| Mineur | Fond et bord de contrôle. Annuler, fermer, ajouter une série dans une carte. |
| Danger | Supprimer ou réinitialiser uniquement. Fond rouge à 7 % sur blanc, bord et texte rouge foncé. |
| Filtre | Base mineure avec chevron. Le choix restrictif garde le fond sélectionné et le contour après fermeture. Retour à « Tout » pour neutraliser. |
| Saisie | Base mineure. En édition, blanc et contour turquoise. Au repos, retour au gris même si renseignée. Erreur avec texte explicite et contour rouge. |
| Tag mono | Fond gris commun et choix arrondis. Sélection turquoise clair, texte noir 600 et filet turquoise de 1 px. |
| Tag multi | Boutons indépendants avec case à gauche. Case et texte alignés à gauche. Le formulaire Exercice répartit les muscles secondaires sur trois colonnes. Les abréviations « Abduct. » et « Adduct. » conservent leurs noms accessibles complets. Fond sélectionné, contour turquoise et texte noir 600. |
| Onglets | Fond emphase et texte noir 600 pour l’onglet actif. |
| Jours, mois et années | Même sélection que les tags multiples. Aujourd’hui marqué par un triangle ▲ pointant vers le haut, séance réalisée avec point plein, prévue avec point creux. Les états se cumulent. |
| Navigation basse | Barre blanche fixe de 64 px + marge de sécurité, filet supérieur de 1 px. Trois cibles jointives de même largeur, disques opaques de 52 px, icônes grises au repos. Menu principal et disque actif sur fond emphase avec icône noire. Garder les alertes du chronomètre. Le contenu défile au-dessus. |
| Modale | Titre, contenu défilant, Annuler à gauche et Confirmer à droite. Pas de croix. Pour une destruction, nommer l’action et employer Danger. |
| Clavier | Pavé numérique et ajustements rapides distincts. Préserver les quatre groupes de steppers du clavier. |

L’importance, le contenu (texte, icône ou les deux) et la largeur sont indépendants. Une classe de largeur ne doit jamais changer la couleur ou la police. Prévoir un retour immédiat à l’appui, un focus clavier visible et une désactivation fonctionnelle avec texte atténué. Une action momentanée ne conserve pas le style sélectionné.

### Pastilles d’action

Utiliser `.btn-add` pour tous les ajouts, y compris les sélections multiples. Pour Confirmer, Annuler et Supprimer, `controls.actionBadge` décore les boutons statiques au démarrage. Le rappeler après chaque création dynamique ou remplacement de libellé. Les pastilles décoratives de 20 px conservent le nom accessible et la cible du bouton.

- Confirmer reprend la coche existante. Employer « Confirmer » pour toute validation générique, avec Annuler à gauche sur la même ligne, y compris dans les alertes. Les touches de texte du clavier conservent leur format compact.
- Annuler reste mineur avec une croix blanche sur gris soutenu (`--ink-indication`, #686868).
- Supprimer porte une corbeille blanche sur rouge (`--red`, #8B0000), y compris dans les menus et le clavier de séries.
- Désactivation prioritaire pour toutes ces pastilles et le plus des ajouts, avec fond gris clair (`--darker_grey`, #BBB).

## Cartes et séries

- **Contenu** — graphique ou résumé, blanc, bord discret, sans ombre ni fausse action.
- **Navigation** — objet à ouvrir, par exemple routine ou plan. Cible sur toute la carte avec chevron, activation clavier et retour d’appui. Éviter les contrôles imbriqués dans cette cible.
- **Interaction par zone** — exercice en séance ou routine. Séparer les cibles de l’en-tête, des informations, des séries et du bouton Série. Première lettre en majuscule à l’affichage uniquement. Titre sur une ou deux lignes, centré verticalement avec le crayon en séance et l’icône Info en routine. Le même crayon en haut à droite de la saisie des séries ouvre la modale d’exercice.

Les quatre vues de séries conservent le repos et masquent les unités. Historique sur deux lignes en Séance et Saisie Exercice uniquement. Clavier direct réservé aux deux écrans de saisie. Préserver les couleurs RPE de 5 à 10 par demi-point, le fond de ligne réalisée à 26,25 % et l’historique à 70 % de la teinte sur le fond du panneau. Bord extérieur invisible. Répétitions, charge et repos sans bord individuel hors édition. Conserver la couleur métier pendant la sélection de ligne. Cellule en édition blanche avec contour turquoise.

## Compléments v1.1

### Actions et dialogues

- **Confirmer** porte une pastille de 20 px, comme Ajouter. Coche Lucide turquoise sur disque noir en majeur, blanche sur turquoise en mineur. Désactivé, le disque devient gris et la coche reste visible. Désactiver aussi le bouton en HTML.
- **Bouton icône** — Retour, Fermer, Plus, Détails, Réglages, Modifier. Cible 44 × 44 px, fond transparent, icône gris #343434 de 20 px. Fond gris à l’appui, rayon 10 px, nom accessible obligatoire.
- **Dialogue de saisie** — le pied utilise le conteneur modal-actions. Deux actions occupent chacune la moitié de la largeur utile après déduction de l’espace central. Une action unique prend toute la largeur. À l’ouverture, `modalDialog.show` respecte le focus explicite ou cible le titre, puis à défaut le formulaire ou le dialogue, sans encadrer la première commande. Préserver le focus visible au clavier sur les commandes.
- **Menu contextuel** — séance, routine, plan, exercice de séance ou de routine. Lignes de 48 px minimum, icône et texte 16 px / 500 alignés à gauche, fond transparent, retour gris à l’appui. Supprimer en rouge après séparation, en dernier. Annuler reste mineur.
- **Superset en séance ou routine** — liste de sélection avec carré coché de 22 px, fond sélectionné et repère de couleur du groupe. Pied Annuler / Confirmer.

### Saisie et retour d’appui · v62

- Le champ simple et la zone multiligne partagent le fond gris au repos, puis le fond blanc `--focusedBack` et un seul contour turquoise de 2 px `--focusedBord` au focus, y compris en modale. Une erreur signalée par `aria-invalid=true` reste prioritaire. Le sélecteur reprend le blanc pendant toute l’ouverture, même filtré ou modifié. À la fermeture il retrouve son état antérieur ou celui du nouveau choix.
- Le retour « impact fonte » de `components/controls.js` comprime la commande en 75 ms sans déplacement vertical. Elle reste enfoncée jusqu’au relâchement. À pleine intensité, elle tombe alors de 5 px, se comprime à 86 % de hauteur et 97 % de largeur et s’assombrit de 12 %. Deux rebonds amortis de 2 px puis 0,5 px terminent le mouvement. La séquence de relâchement dure 220 ms. Les boutons ordinaires, menus, cartes, onglets, jours du calendrier simple et sélecteurs déclenchent leur action une seule fois après le dernier rebond. Une annulation ramène la commande au repos en 110 ms sans impact.
- Au relâchement, le rebond démarre immédiatement. Le fond, le texte et le contour de sélection commencent 40 ms plus tard (`--paint-delay`) et finissent ensemble à 220 ms (`--release-duration`, en millisecondes). `controls.js` applique temporairement `data-release` pour prévisualiser le choix et effacer le précédent en choix simple. Réutiliser les règles visuelles de l’état final. Ne modifier ni les attributs ARIA ni les données pour cet aperçu. Les options de liste sélectionnées ont un filet de 1 px. Les supersets conservent leur repère métier. Le focus clavier reste immédiat.
- En sélection simple, la semaine et le calendrier appellent `controls.selectDay` avant tout chargement asynchrone. La sélection définitive remplace l’aperçu au même instant sur les deux dates. Le mode période conserve sa gestion des bornes.
- Intensité de 100 % pour les boutons majeurs, les validations et le clavier, 75 % pour les autres boutons, les menus et la navigation, 50 % pour les champs, sélecteurs, cases, radios, tags, onglets et calendrier. Dans « Boutons et saisie », les cases multiples, radios et tags mono précèdent « Matériel · choix multiples ». Les exemples reprennent `.app-check` et `App.TagGroup`.
- Les champs natifs, liens, touches du clavier et cellules de saisie des séries, le chronomètre, les points de graphique et les deux dates d’une période gardent leur réponse immédiate. Préserver aussi le geste direct pour le sélecteur de fichiers, la copie et le partage système avec `data-immediate`. Les glissements et le déplacement de cartes gardent leurs propres gestes.
- Sans animation, notamment avec « Réduire les animations », aucun délai n’est ajouté. Pour les commandes gérées directement au relâchement, utiliser `controls.afterImpact` comme dans les cartes de séance et de routine.
- Les limites tactiles sont celles du début de l’appui. Sortir de la cible annule l’action et rend la taille initiale. Le clavier consulte `controls.cancelledRelease` avant sa validation au relâchement. Aucune animation sur un contrôle désactivé ou avec la réduction des animations.

### Listes de valeurs et navigation · v54

- Utiliser `controls.metricControl` pour les modificateurs de Mésocycle, Progression et Ajout de routine ainsi que le seuil RPE. La galerie « Cartes dépliables et valeurs » illustre le paramètre facultatif `optionIcon(valeur)` qui renvoie un nom Lucide. Les listes à choix unique affichent un disque de 22 px à gauche. Les supersets à choix multiples conservent la coche carrée et leur couleur de groupe. L’option choisie utilise le fond turquoise clair et un filet intérieur de 1 px. Le focus clavier reste visible.
- La liste utilise `modalDialog.show` au premier plan. Le fond transparent intercepte tout le geste extérieur jusqu’au clic. Échap ou le premier toucher extérieur ferme uniquement la liste. Une action en arrière-plan demande un second toucher.
- Largeur fixe de 60 % de la zone visible, marges de 8 px, lignes de 44 px minimum. La hauteur suit le contenu jusqu’à 90 % de la hauteur visible, sans limite de nombre de choix. Au-delà, la liste défile et présente le choix courant dès l’ouverture. La liste recouvre le champ. Quand la liste dispose de place sous le champ, elle se déplie vers le bas depuis le haut du champ. Quand elle se loge au-dessus, elle se déplie vers le haut depuis le bas du champ. Si aucun côté ne suffit, décaler la liste juste assez pour la garder visible. Conserver le défilement pour les listes plus longues ou sur écran court. Utiliser un fond blanc opaque pour la liste et un rayon de 26 px. Ouverture depuis le champ avec la progression commune de 220 ms. La liste s’étend depuis 65 % de sa hauteur avec deux rebonds amortis et un dépassement maximal de 4 px. Ouverture immédiate avec réduction des animations.
- Tous les champs déroulants utilisent la liste commune. Le mode simple affiche une valeur, un éventuel pictogramme Lucide et le chevron. Le texte long est tronqué dans le champ et affiché en entier dans la liste. La classe `library-filter` conserve le contour actif après un choix restrictif.
- Les champs `select` de la page sont raccordés au démarrage. Pour une liste créée à la demande, appeler `controls.bindSelect(select)` une fois insérée, comme dans Coach et la galerie. Rappeler cette fonction après une affectation directe de valeur. Les options sont relues à l’ouverture. Le nombre de cycles utilise directement `metricControl` avec `simple:true` et un libellé de champ distinct des options.
- Conserver les tags, radios, cases, calendriers et menus d’actions pour leurs usages respectifs.
- Menu permanent à gauche. Au centre, reprendre le pictogramme de la section si la destination en est la racine. Conserver la flèche vers un parent intermédiaire.
- Utiliser `App.formatExerciseOrigin` dans la fiche et l’édition pour les exercices natifs, modifiés, importés et créés.

### Tags à choix unique

Utiliser `App.TagGroup` avec `mode: 'mono'`. Le groupe porte une seule surface grise, même sur plusieurs lignes. La sélection est une pastille turquoise clair bordée de turquoise, avec un texte noir. Les autres choix restent transparents. La dernière rangée conserve la largeur des colonnes et l’alignement à gauche. Un second appui sur la sélection la conserve. Le calendrier garde son action dédiée. Les notes peuvent rester sans valeur avant la première réponse.

Pour deux choix, utiliser `App.TagGroup.binary` et, pour l’exécution, `App.TagGroup.symmetry`. La modale gère la confirmation et l’annulation. Les onglets de navigation et les cases à cocher gardent leurs propres comportements. Dans la galerie « Boutons et saisie », comparer Exécution, Note et Matériel aux tags multiples.

### Choix et valeurs

- **Case** pour plusieurs choix indépendants, carré arrondi de 22 px. **Radio** pour un choix exclusif, cercle de 22 px. Les trois sources de série d’une routine forment un groupe radio nommé « Valeurs pour les séries ajoutées ». Utiliser `.radio-group` pour le groupe, `.choice-row` pour chaque libellé avec le radio `.app-check` à gauche et le texte dans un `span`. Les cases indépendantes reprennent `.choice-row` sans groupe. Centrer le disque sur la hauteur totale du texte et aligner toutes les lignes du libellé à gauche. La galerie reprend les libellés de la modale. **Tags mono à deux choix** pour la symétrie et la vibration. Toute la ligne libellée est activable, hauteur minimale 44 px.
- **Sélecteur de valeur** — partager la base des filtres. En version simple, afficher un libellé externe et la valeur, par exemple le nombre de cycles. En version composée, libellé 14 px / 500 à gauche, valeur 16 px / 600 à droite avant le chevron. Contour actif pendant l’édition. Fond teinté pour les modificateurs non neutres de routine, mésocycle et progression.
- **Carte dépliable** — en-tête entier activable, 44 px minimum, titre 17 px / 600 et chevron Lucide haut ou bas. Relier le bouton à son contenu avec aria-expanded et aria-controls. Déplier sans appliquer la couleur de sélection.
- **Clavier de séance** — quatre groupes de steppers. Trois colonnes de chiffres ou de commandes d’édition, puis une colonne Mode, Prévu, Fait, Fermer. Adapter les actions au contexte. La galerie simule les deux modes sans modifier de séance.

## Maintenance et validation

1. Mettre à jour cette charte et la galerie ensemble. Garder les propositions dans design-system.css sous #a0Design. Employer les composants de production dans la galerie. Isoler les données et simuler uniquement les effets qui agiraient sur l’application. Les spécimens de navigation et de clavier simulent les interactions sans accéder aux commandes réelles.
2. Tester les largeurs 320, 375, 390 et 430 px, les titres longs, les décimales, le zoom, le focus et les états désactivés. Vérifier sur iPhone en PWA les zones sûres, le clavier, les gestes et le mode hors ligne.
3. Continuer à organiser les variables en valeurs de base, rôles graphiques puis composants. Migrer les contrôles puis les cartes et la typographie, écran par écran. Documenter les exceptions et retirer les variantes obsolètes après vérification de leurs usages.

## Implémentation v38

Les rôles CSS sont définis dans style.css. Les cartes, champs, boutons, onglets et sélecteurs y partagent leurs états. Les classes de largeur sont indépendantes des variantes d’action. Les écrans Mésocycle et Progression emploient un en-tête dépliable et des sélecteurs de valeurs.

Le module components/controls.js centralise les pastilles de confirmation, la géométrie des touches d’édition, les sélecteurs composés et les repères de superset. La galerie et les deux éditeurs utilisent la même palette. Un exercice hors groupe conserve un espace transparent de 6 px. La couleur désigne le groupe propriétaire et la coche indique l’appartenance au groupe en cours.

Contrôler sur iPhone les en-têtes longs, les zones tactiles et l’ouverture des menus au bas des cartes. Les couleurs métier du Coach, du chronomètre, du RPE et des supersets restent spécifiques.

## Maintenance v39

Les variables de typographie et les couleurs présentées dans la galerie proviennent des styles calculés de la page. Les rôles spécifiques au chronomètre, aux graphiques, au Coach et aux petites légendes sont déclarés dans la racine CSS. Les sélecteurs de valeurs de Mésocycle, Progression, Ajout de routine et de la galerie utilisent la même fonction metricControl. Les écrans conservent leurs listes de valeurs et leurs calculs. La touche Échap referme le menu en conservant la modale parente.

### Contrôles reproductibles

- `python3 scripts/check_design.py` lit les ressources déclarées par la page et vérifie leur présence dans le cache initial. Il contrôle les rôles des boutons HTML, les anciennes variantes, plusieurs dimensions de référence, les variables absentes et les valeurs brutes de typographie et de couleur. Cette analyse textuelle ne résout pas la cascade CSS et ne détecte pas toutes les classes assemblées dynamiquement.
- `python3 scripts/check_mobile.py` charge les fichiers locaux dans Chromium avec une base éphémère. Le test bloque les requêtes externes et désactive le service worker. Il contrôle notamment les en-têtes dépliables, la fermeture d’un sélecteur au clavier, les débordements horizontaux dans la galerie, les touches doubles, les marqueurs de groupe, les confirmations et le partage du pied de modale.
- Pour préparer les tests mobiles dans un environnement Python isolé, installer Playwright avec `python3 -m pip install playwright`, puis `python3 -m playwright install chromium`. La variable A0_CHROMIUM peut désigner un exécutable déjà installé.

### Points à contrôler sur iPhone

Vérifier le rendu après une mise à jour et une relance hors ligne. Parcourir une séance longue, un superset, les deux éditeurs de séries et les paramètres de routine. Tester les contacts entre lignes, la fermeture du clavier au-dessus du chronomètre et la visibilité du dernier choix dans un menu en bas d’écran. Vérifier également les libellés longs, le zoom et les réglages de taille du texte. Les tests de dimensions Chromium ne reproduisent pas les gestes et le rendu de Safari.

## Statistiques — v43

Les indicateurs et périodes réutilisent les Tags mono et leurs états CSS communs, sans surcharge de couleur locale. Le résumé utilise l’accent foncé, les messages sans données le texte secondaire et le focus l’accent foncé. Le SVG utilise la largeur disponible et conserve ses proportions ; les couleurs et épaisseurs métier du graphique restent inchangées.

Dans « Boutons et saisie », les deux exemples Matériel utilisent `App.TagGroup`. En mode mono, un seul des quatre tags est sélectionné dès l’ouverture. Retoucher le tag actif conserve ce choix. Le groupe multiple reste indépendant.

`App.TagGroup` accepte des chaînes ou des objets `{ value, label, ariaLabel }`. Le composant gère la sélection, les classes, `aria-pressed` et les clics ; l’écran fournit les valeurs et le callback `onChange`. `setSelection` synchronise sans déclencher le callback. Dans les statistiques, les deux groupes conservent quatre colonnes et sont instanciés également dans la vue intégrée.

## Carte graphique — v45

Les quatre périodes sont intégrées sous le graphique, dans la même carte de contenu, avec un retrait latéral et inférieur de 12 px. Réutiliser `App.TagGroup` en mode mono à quatre colonnes et les classes `stats-chart-card` et `stats-chart-periods`. La vue intégrée clone la carte entière une seule fois. La rubrique Graphiques de la galerie illustre cette composition sur données fictives.

## Sélecteurs de période v59

`App.components.periodTags` partage le dernier tag Calendrier entre les deux configurations et la galerie. `App.TagGroup` accepte une icône Lucide et une action différée pour ouvrir le calendrier même si ce tag est déjà actif. Les autres tags gardent leur fonctionnement. Le libellé sous les tags indique les dates confirmées. La galerie utilise des données fictives.

## Statistiques v70

La règle v45 des quatre périodes dans la carte reste applicable à la fiche et à sa vue intégrée. Dans la section Statistiques, `analysisPeriods` configure un seul `App.TagGroup` à six choix sous l’en-tête. Le contrôle reste hors de la zone défilante. Voir la rubrique Graphiques de la galerie.

- `controls.sequence` extrait le comportement des flèches de Séance. Une cible absente désactive son bouton. Le bouton central reprend `header-date-btn` et remonte dans la hiérarchie.
- `listCard.createStructure` fournit les lignes de navigation. La synthèse commune `App.components.volumeSummary` aligne trois colonnes. À gauche, le nombre réalisé en gras suivi de son unité. Au centre, la moyenne « / semaine ». À droite, « Objectif » et la cible de la période en accent foncé. Sans objectif, afficher « Objectif — ». Les dates restent visibles sous les tags, y compris pour les périodes prédéfinies.
- `controls.disclosure`, `stats-chart-card`, les tags mono et le SVG de la fiche composent la carte. La sélection par identifiant étend le repérage du point le plus proche. `App.stats.plot` utilise des barres pour les séances, séries et séries par semaine. Le contour en pointillés signale une semaine incomplète. Les autres indicateurs gardent la courbe.
- `setRow.totals` place « Séries », « Réps », « Poids », « RPE » et « Repos » au-dessus des valeurs et des séries. Poids totalise les répétitions multipliées par la charge. Le repos moyen en minutes et secondes utilise les durées renseignées, zéro compris. Séance compte les séries efficaces réalisées. `setRow.routineTotals` applique le même seuil aux séries prévues, sans modifier la routine.
- Les cartes et la saisie utilisent la même grille. Séries occupe 36 px pour centrer le libellé, Réps et Poids 1,35 fr chacun, RPE 1 fr et Repos 1,25 fr. En séance, la référence occupe 1,65 fr et affiche la date JJ/MM/AA ou « Histo », sans total. En saisie, ce bouton permet de changer de référence.
- `App.components.exerciseSessionCard` partage la carte de séance entre Histo et Statistiques. Les six colonnes des totaux et des séries en lecture seule utilisent la même grille, avec le 1RM en dernière colonne. Histo démarre déplié et permet de rejoindre la séance. Sélection et dépliage ont deux cibles distinctes. Le mode `setRow.card({…}, index, {readOnly:true, orm})` remplace l’historique par le 1RM sans action de saisie. La galerie montre cette variante.
- `App.stats.renderMetricSummary` partage le libellé, la date, la valeur et la comparaison entre Exercice, sa fiche et la galerie Graphiques. Conserver les gestes de repli et d’accès à l’historique. La variation signée reste neutre pour tous les KPI, y compris le RPE. La marge gauche du SVG suit la largeur des graduations.
- Le seuil RPE utilise `controls.metricControl` de Mésocycle. Les valeurs vont de 5 à 10 par demi-point.

### Questionnaire du Coach

Réutiliser les onglets du Coach, le sélecteur d’historique de Santé, `textarea.input` et les confirmations communes. Les cartes de navigation de Statistiques et du Coach partagent `listCard.link` (chevron, focus et activation clavier). Le dialogue unique utilise `modalDialog.bind` avec `autoSave:true` pour la saisie enregistrée au fil des changements. Fermer conserve le brouillon. Les dialogues à validation explicite gardent leurs deux actions. Pour naviguer entre zones, reprendre `controls.sequence` des séances.

`App.TagGroup.rating` affiche de 0 à 5 puis de 6 à 10 dans six colonnes fixes. La dernière ligne est alignée à gauche. Voir la galerie Boutons et saisie. Les notes utilisent le mode mono de `App.TagGroup` avec `allowEmpty:true` pour éviter de choisir 0 à la place de l’utilisateur. Le défaut des autres écrans reste le premier choix. La grille de durées utilise les mêmes radios natifs `.app-check`. Voir la galerie Boutons et saisie. Les libellés de contexte restent lisibles une fois cochés. Sur les écrans étroits, la grille peut défiler horizontalement pour conserver les cibles de 44 px.

Dans Coach → Semaine, les journées réutilisent controls.disclosure de Mésocycle. Les indicateurs associent symbole et libellé explicite. Les minutes d’activité utilisent les champs numériques input des objectifs de Statistiques dans le dialogue du questionnaire.

## Bilan de séance v71

`modal-context-action` et `modalDialog.bind` en mode fermeture seule reprennent le menu et la modale standard. `App.components.renderSessionReport` assemble les cartes de Statistiques, `controls.disclosure` et les icônes de `getSessionMedalIconMap`. La galerie Graphiques partage ce rendu avec des données fictives. Conserver le bouton Fermer accessible pendant le défilement.

### Illustrations de confirmation

`confirmDialog.confirm` accepte un nom Lucide facultatif dans `icon`. Update et Reset affichent sous le message une illustration décorative centrée verticalement entre la fin du message et le pied de la modale, sur la moitié de la largeur, de hauteur limitée par la fenêtre. Le trait de 9 px concerne uniquement ces illustrations de grande taille. Les boutons conservent leurs icônes habituelles. Sans option, la confirmation reste textuelle. Les cartes de réglage reprennent `list-card` et ouvrent `modalDialog` comme la durée d’une répétition.

### Hauteur des zones de texte

Dans le corps de la modale standard, `note-fields` répartit la hauteur disponible entre les groupes, libellés compris. Les instructions de routine occupent tout le groupe. Dans Commentaire de séance, instructions et commentaires disposent chacun d’une moitié et défilent indépendamment. Avec `note-fields--exercise`, la zone de saisie occupe 50 % de la hauteur utile. Sur écran court, le corps défile pour garder les contrôles accessibles et les actions en place.

### Image d’exercice

Dans la fiche d’édition, reprendre la carte de bibliothèque (`list-card`, vignette et bouton mineur Modifier). La modale standard `modalDialog` réunit aperçu, choix de source, saisie du lien et état de chargement. Confirmer applique le choix au brouillon de la fiche. Restaurer ne concerne que l’image native. Les sélecteurs de fichier utilisent `data-immediate` pour conserver le geste utilisateur.

### Périodes et confirmations de suppression

Dans `periodTags`, la période occupe toutes les colonnes de la grille, centrée sur une seule ligne. Pour supprimer une séance ou un exercice, utiliser `confirmDialog` avec `Trash2` et le bouton Danger « Supprimer ». L’illustration garde les dimensions de Reset à 65 % d’opacité. Le bouton conserve son contraste.

### Séance et retour d’Update

Le bouton de date de Séance garde le style partagé `.header-date-btn` et occupe 40 % de la largeur de l’écran, flèches exclues. Pour le résultat d’Update, `confirmDialog` reprend le pictogramme RefreshCw et propose une seule action Fermer via `acknowledgeOnly`. La demande initiale conserve Annuler et Confirmer.
