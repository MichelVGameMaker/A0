# A0 · Architecture et points d’entrée

Le point d’entrée pour une reprise est [AGENTS.md](../AGENTS.md). Cette carte aide à choisir les fichiers à lire. Les API d’interface figurent dans le [répertoire de composants](design-system.md#répertoire-de-composants).

## Du geste à l’enregistrement

- `index.html` porte les écrans, dialogues et scripts. Vérifier leur ordre de chargement. `init.js` raccorde notamment les commandes globales de navigation.
- `state.js` fournit des fonctions partagées de `window.App`, notamment les dates et le cycle du plan. `preferences.js` contient les règles de valeurs par défaut.
- Les modules `ui-*.js` orchestrent la lecture des données, le rendu et les actions métier. Chercher le nom de la commande et son appelant avant de changer une signature.
- `components/` concentre les interactions réutilisables. Passer les données et callbacks propres à l’écran. Les variables de rôle et les états communs vivent dans `style.css`.
- `db.js` centralise les accès IndexedDB. Contrôler les chemins de lecture et d’écriture. Pour une évolution de données, examiner aussi `data-exchange.js` et `github-sync.js`. Ne pas utiliser les données personnelles pour les tests.
- `sw.js` gère le cache PWA. Pour une livraison de ressources mises en cache, synchroniser les URL avec `index.html` et changer la version une fois. Le cache de ressources et les données de séance ont des cycles de vie distincts.

## Où intervenir

| Sujet | Modules à suivre |
|---|---|
| Date et séance | `init.js`, `ui-week-strip.js`, `ui-month-calendar.js`, `ui-session.js` |
| Routine | `ui-routines-list.js`, `ui-routine-edit.js`, `ui-routine-execution-edit.js` |
| Fiche exercice | `ui-exercises-list.js`, `ui-exercise-read.js`, `ui-exercise-edit.js` |
| Séries et repos | `components/list-card.js`, `components/set-row.js`, `components/set-editor.js`, `ui-session-execution-edit.js`, `ui-routine-execution-edit.js` |
| Planification | `ui-planning.js`, `ui-meso.js`, `ui-progression.js` |
| Analyse et Coach | `ui-stats.js`, `ui-volume.js`, `ui-coach.js` |
| Réglages et galerie | `ui-settings.js`, `ui-preferences.js`, `design-system.js`, `design-system.css` |

## Exemple à suivre pour une série

Depuis une carte, identifier la cellule et le rang transmis à `App.openExecEdit` ou `App.openRoutineMoveEdit`. Les deux parcours utilisent `#screenExecEdit` avec des panneaux distincts. Vérifier le branchement des champs au clavier, la mise à jour des classes de la ligne, la sauvegarde, puis le retour à l’écran appelant. Une écriture réussie peut laisser une ligne visuellement périmée. Contrôler les deux résultats indépendamment.

La galerie utilise des données fictives. Son CSS reste limité à la démonstration. Un correctif nécessaire dans plusieurs écrans appartient au composant ou au style partagé.

## Lexique des muscles

Dans `cfg.js`, `CFG.muscleLabel` traduit les clés du catalogue et les niveaux g1, g2 et g3 pour l’affichage. `CFG.muscleOptions` trie les libellés et conserve les valeurs sources dans les sélecteurs et les tags. Le mode compact fournit aussi les noms accessibles. Les listes, fiches, filtres et objectifs utilisent ces fonctions. Les calculs et les sauvegardes conservent les clés originales. Les muscles secondaires `quadriceps` et `quads` partagent un tag. L’enregistrement préserve les clés déjà présentes.

La langue par défaut est `fr`. Une nouvelle langue peut compléter les dictionnaires avant de définir `CFG.language` au démarrage. Toute clé sans traduction garde son libellé source. Aucun réglage de langue dans cette version.

## Mise à jour hors ligne

Le service worker installe les ressources de démarrage ensemble, hors cache HTTP existant. Les deux URL de lancement utilisent le même document en cache. Chaque livraison doit synchroniser CACHE_VERSION et le numéro affiché dans index.html (appVersion), contrôlés par scripts/check_design.py. Réglages → Application affiche ainsi la version de la page chargée, même hors ligne. Le bouton Update demande une mise à jour et attend la fin de l’installation avant de recharger. Update conserve la version de départ dans sessionStorage pour cet onglet. Après le premier rendu, comparer avec appVersion et afficher le résultat une seule fois. Une demande issue d’une version antérieure à v98 ne fournit que le témoin de recalcul des 1RM, donc afficher la version active seule. Si la vérification ou l’installation échoue, garder la page ouverte et permettre une nouvelle tentative. Réserver clearAppCache à Reset. La détection des erreurs de chargement dans index.html doit précéder les liens CSS et rester indépendante des scripts externes.

## Statistiques v63

Le point d’entrée unique est `App.openVolume`. Dans `ui-month-calendar.js`, `App.analysisWindow` distingue la période affichée des jours observés pour les choix classiques et personnalisés. Le seul gabarit `screenStatMuscles` contient le titre, la période et un corps défilant. `ui-volume.js` pilote les trois niveaux, les listes et les sélections. `ui-stats.js` fournit `App.stats` aux trois niveaux, à la fiche et à l’historique. Une lecture des séances à l’ouverture regroupe les passages d’un exercice par identifiant de séance. Changer de période ou de KPI réutilise cette lecture. La sélection conserve l’identifiant même quand les dates coïncident.

La période reste dans `volumeSettings.range`. Les clés locales `stats.1.*` et `stats.2.*` mémorisent le KPI et le repli. `minTrackedRpe` alimente `getMinTrackedRpe()`. La règle commune `App.stats.isEffectiveSet` alimente les indicateurs, l’historique et le bilan de séance. Aucun changement de schéma ni réécriture des séances. Voir les [règles UX](ux-rules.md) et les [calculs](decisions.md).

## Dialogues et retours · v49

`components/modal-dialog.js` centralise l’ouverture modale native. Utiliser `bind` et `open` pour les formulaires, y compris le partage, les plans et les routines. Les menus, la galerie et le calendrier utilisent `show` et gardent leurs propres actions. Le chronomètre non modal reste indépendant. `confirmDialog` délègue à ce module. Pour les retours variables, l’écran indique la destination dans `data-back-target` sur sa commande de retour. `init.js` conserve le gestionnaire réel et reprend l’icône du menu.

`preferences.resolveNewSet` consomme `db.previousExerciseSets` en une lecture des séances. Aucun changement de schéma.

## Listes de choix · v52

`components/controls.js` associe un seul sélecteur à chaque champ via `bindSelect`. Le champ source conserve les valeurs et gestionnaires métier. Le bouton affiche le libellé et l’icône portée par `option.dataset.icon`. Seul un changement utilisateur déclenche `input` puis `change`. Les changements de visibilité, de disponibilité ou d’options synchronisent le bouton. Pour les valeurs assignées par script, rappeler `bindSelect` ou `App.updateValueState`. Aucun changement de schéma.

### Coach · Questionnaire du dimanche

Dans `ui-coach.js`, la semaine civile se termine le dimanche à Paris. Les sept disponibilités vont du lundi suivant au dimanche inclus. Le brouillon local `a0.coach.draft.AAAA-MM-JJ` conserve sa révision de départ. La déconnexion explicite le supprime. Il ne fait partie ni des exports ni des envois automatiques de séances. Les semaines précédentes restent consultables en lecture seule sur GitHub.

`github-sync.js` partage le coffre, le contrôle du dépôt privé, le client et l’encodage avec les séances. La lecture versionnée de `checkins/AAAA-MM-JJ.json` fournit le SHA nécessaire à la modification sur main. Une création sans SHA ne peut remplacer un fichier existant. Après conflit, actualiser et vérifier la version distante avant de choisir de reprendre GitHub ou de confirmer le remplacement.

Le document garde les champs du protocole (date, sommeil, fatigue, douleurs avec intensite/evolution/note, disponibilites, commentaire). Le contexte, le côté et les précisions restent dans note. L’application ajoute planning (date, minutes, salle), contraintes et validatedAt en UTC. Les anciens fichiers restent lisibles. Seuls les choix interprétables de J−7 sont proposés, les textes libres restent vides. Une intensité nulle ne nécessite aucune évolution. La validation confirme les notes, les huit zones et les sept jours.

L’agent vérifie le dimanche à 19 h le fichier de ce dimanche, puis le relit avant le bilan du lundi à 7 h. Il ne demande que les éléments obligatoires absents. Aucune présélection ni aucun brouillon local ne vaut réponse.

### Coach · Bilan et semaine v66

Les rapports conservent le format de base. Le champ status vaut preliminary ou final. Les anciens bilans portant la mention « bilan anticipé » sans statut restent identifiables. La date du fichier est celle du lundi du plan. Le sélecteur conserve les anciens rapports. Actualiser relit main même si la date n’a pas changé.

Bilan présente signals (label, level, text), cycle (phase, focus, start, review), goals (label, baseline, current, target, next), observations et detail. Semaine utilise actions si ses sept dates se suivent depuis le lundi du rapport. Chaque entrée donne title, minutes, place, text, short et exercises (name, dose, exercise_id). Sinon, les anciennes cartes restent lisibles. Les séries locales cochées sont rapprochées uniquement par date civile à Paris et identifiant exact. Ce rapprochement ne valide ni la charge ni la variante. Aucune séance n’est créée ou modifiée.

Questionnaire ajoute marcheMinutes et cardioMinutes (hors marche). Ces entiers facultatifs concernent la semaine écoulée. Les champs repartent vides chaque semaine, null reste distinct de zéro. Santé les représente en minutes dans le sélecteur d’historique.

## Analyse de séance v71

Le bouton Analyse de la ligne des commentaires réutilise le calcul du bilan et l’historique chargé pour les cartes de la séance. À l’ouverture du dialogue en lecture seule, les données sont relues après les changements de type. `ui-session.js` lit la séance et appelle une fois `db.listSessionDates({includeSessions:true})`. `App.stats.sessionReport` regroupe les passages de chaque exercice par variante. Il réutilise `computeMetrics`, `estimate` et le calcul des médailles `App.evaluateMedals` extrait de l’éditeur. Aucun bilan enregistré ni transfert réseau. Le rendu ignore les réponses tardives après fermeture ou réouverture.

## Jour de séance

Depuis v76, le jour choisi sur l’appareil fait foi. Dans `state.js`, `App.ymd` reprend le calcul local du calendrier. `App.sessionId` en déduit AAAAMMJJ et `App.sessionISO` écrit AAAA-MM-JJT00:00:00 sans fuseau pour la séance et ses exercices. Lire une clé courte avec `App.parseSessionDate`. Les dates de série restent des instants UTC et peuvent correspondre à une modification ultérieure.

Depuis v77, ouvrir la base ne recalcule aucun jour de séance. La version 4 de la base reste compatible avec les appareils ayant ouvert la v76. Les changements déjà effectués restent acquis. Depuis v78, Réglages → Données → Charger séances conserve le jour fourni. Préparer un fichier cohérent avant import. Un ancien export UTC ne sera pas corrigé. Les horodatages des séries ne déterminent jamais le jour. Histo utilise la clé courte issue de l’identifiant pour sélectionner, afficher et rouvrir la séance depuis Stats.

L’import remplace toutes les séances locales après confirmation. Conserver la sauvegarde originale et vérifier les saisies postérieures à l’export avant remplacement. En cas de changement des identifiants, désactiver l’envoi automatique GitHub avant import. La synchronisation ne supprime pas les anciennes clés distantes.

## Transfert de plans et de routines

Dans Réglages → Données, les quatre cartes de sauvegarde et d’import réutilisent les gestionnaires de `ui-admin.js`. L’export des plans inclut les routines référencées par les jours et les modules de progression, si elles existent en base. `preparePlanImport` compare les identifiants puis les contenus normalisés.

- Routine incluse et absente de la destination, elle est ajoutée.
- Même identifiant et même contenu, la routine locale est réutilisée.
- Même identifiant et contenu différent, une copie reçoit un nouvel identifiant et un nom disponible. Les jours et les modules importés pointent vers cette copie. L’original reste intact.
- Sans routine incluse, la référence locale de même identifiant est utilisée sans comparaison. Si elle manque aussi, le lot est refusé avant écriture.

Les plans sont ajoutés sans remplacer les plans existants. `db.writeImport` enregistre plans et routines ensemble. Les commandes FitHero sont dans Réglages → Application → Admin. « Gérer » associe les slugs inconnus et « Mettre à jour » génère le fichier de mapping.

## Images des exercices (v94)

`exercise-images.js` partage l’aperçu, la préparation et la résolution différée des images entre liste, fiche et éditeur. Une référence `a0-image:<id>` pointe vers un Blob dans `exercise_images` (IndexedDB v5). Le fichier et l’exercice ou sa personnalisation sont écrits et supprimés ensemble. Les chemins natifs restent inchangés. Les anciennes URL restent distantes tant qu’on ne les télécharge pas explicitement.

Téléchargement HTTPS sans identifiants, soumis à CORS. Entrée limitée à 15 Mio, GIF conservé tel quel, image fixe réduite à 800 px sur le grand côté, en WebP ou JPEG si l’encodage WebP manque. Le stockage est indépendant du cache mais disparaît lors d’un Reset ou d’un effacement des données du site.

Réglages → Admin exporte une archive ZIP A0 (100 Mio maximum, entrées non compressées, fflate 0.8.4 embarqué sous licence MIT). Elle contient `exercises.json` au format v2 avec un manifeste `images` et les fichiers personnalisés dans `images/`. L’import vérifie les associations, l’empreinte SHA-256 des images, le décodage et les références métier avant remplacement atomique. Un ancien JSON sans pièces jointes remplace aussi les images personnalisées. Conserver le ZIP entier.

### Fatigue avant séance · v100

Le champ facultatif `session.fatigue` contient un entier de 1 à 10 ou `null`. La première option « Fatigue » efface la note. Les changements suivent la même file d’écriture que le lieu et le type, y compris avant le premier exercice. Le JSON des séances conserve cette valeur et accepte les anciennes séances sans ce champ. Elle est indépendante du questionnaire Coach et du motif d’arrêt.
