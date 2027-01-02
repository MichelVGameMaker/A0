# A0 · Vérifications avant livraison

## Contrôles automatisés

Depuis la racine du dépôt, sur des données fictives et une origine isolée, avec Python, Node.js, Playwright et Chromium disponibles, lancer les commandes utiles au changement.

```sh
python3 scripts/check_design.py
node --check ui-month-calendar.js
python3 scripts/check_mobile.py
python3 scripts/check_dates.py
python3 scripts/check_settings.py
```

La commande Node illustre un fichier. La répéter pour chaque script modifié, y compris le service worker. Si Chromium est installé séparément, fournir son chemin avec `A0_CHROMIUM`.

| Contrôle | Couverture de référence en v42 | Limite |
|---|---|---|
| [Styles et cache](../scripts/check_design.py) | Ressources, variables, anciennes variantes, rôles des boutons et dimensions de référence | Ne détecte pas toute duplication fonctionnelle ni toute surcharge CSS |
| [Interactions mobiles](../scripts/check_mobile.py) | Navigation, planification, galerie, confirmations, calendrier et clavier sur données fictives | Les scénarios ne sont pas tous répétés à toutes les largeurs. Le service worker est bloqué. |

## Matrice de vérification ciblée

Choisir les lignes concernées et vérifier au moins un écran déjà utilisateur du composant. Ajouter une assertion reproductible pour une régression quand cela est possible.

| Zone | Manipulation | Résultat |
|---|---|---|
| Réglages | Lancer `scripts/check_settings.py` | Deux validations Reset avec annulation finale, seuil RPE, vibration, GitHub, retour FitHero et [import de plans](architecture.md#transfert-de-plans-et-de-routines) |
| Instructions et commentaires | Ouvrir les quatre modales avec 844 puis 380 px de hauteur | Routine en pleine hauteur, séance en deux groupes égaux, saisie d’exercice à mi-hauteur et actions accessibles |
| Composant partagé | Comparer galerie, ancien écran et nouvel écran | Même composant ou structure commune, mêmes états, aucun style local redondant |
| Cartes | Nom long, détail, ajout et touches de part et d’autre de l’interligne | Bonne cible à chaque fois, nom en base inchangé |
| Séries | Parcourir les quatre [contextes](ux-rules.md) | Repos partout, historique dans les deux contextes séance, saisie dans les éditeurs |
| Clavier | Fait puis Suivant, puis Ajouter en fin de liste | Statut visible, une seule action par geste, bonne ligne sélectionnée |
| Suppression | Milieu, dernière, unique en séance et en routine | Même rang, rang précédent, puis liste vide et clavier fermé |
| Chronomètre | Rouvrir, ajouter, délier et fermer au-dessus de la barre | Sélection après ajout, fermeture sur deux lignes sans lien, aucun clic transmis |
| Modales | Saisir plusieurs lignes, annuler, confirmer et rouvrir | Annulation sans écriture, texte confirmé intact, focus et actions accessibles |
| Planification | Déplier, modifier une valeur, fermer le menu par Échap | Valeur actualisée, dialogue parent conservé |
| Statistiques | Ouvrir les statistiques dans la fiche et en séance, changer indicateur et période, sélectionner un point | Texte et points non déformés, un seul tag sélectionné par groupe, `aria-pressed` cohérent, clic répété sans changement, période initiale 3M, sélection Tag standard, résumé et focus lisibles ; vérifier aux largeurs 320, 375, 390 et 430 px |
| [Jour de séance](architecture.md#jour-de-séance) | Exécuter `scripts/check_dates.py` en complément du contrôle mobile | Ouverture et import sans conversion, hiver et été à Paris, flèche précédente, en-tête, sélection et réouverture depuis Histo, instant de série intact |
| Calendrier | Comparer les vues, franchir décembre, choisir le 29 février 2028, fermer sans choisir | Dimensions stables, année correcte, seule la validation d’un jour change la date |

## Vérifications physiques et bilan

Sur iPhone en PWA, contrôler la zone sûre, les gestes rapides, le dernier élément d’une longue liste, les champs multilignes avec le clavier système et le retour après installation d’une mise à jour. Relancer hors ligne après chargement complet. Utiliser un profil de test. Ne jamais effacer les données personnelles pour tester le cache.

Dans le bilan, distinguer les tests réussis, les échecs et les cas non exécutés. Préciser le navigateur, les largeurs réellement exercées et les limites iOS. Les contrôles automatisés ne certifient pas l’ensemble des écrans.

Pour la carte graphique v45, vérifier dans la fiche et la vue intégrée que les quatre périodes sont dans la carte, sans doublon, y compris sans données. Changer de période et vérifier le graphique, puis comparer avec la rubrique Graphiques de la galerie.

Le contrôle mobile lance aussi scripts/check_update.py avec un vrai service worker sur une origine locale isolée à 390 px. Vérifier le refus d’une installation interrompue, la reprise après corruption du CSS et du script de démarrage, puis la lecture hors ligne d’une séance fictive et du stockage local.

## Calendrier v97

Vérifier décembre 2026 du 30 novembre au 3 janvier, février 2021 sans jour voisin et un mois sur six semaines. Choisir le 1er janvier depuis décembre puis rouvrir en janvier. En période, vérifier les bornes et les jours intermédiaires dans les deux mois, y compris les cases atténuées.

Vérifier le pied gauche en sélection simple, les deux actions en mode période, l’ordre inversé entre deux mois, une seule journée, la réouverture et l’annulation. Contrôler le maintien des dates après navigation, modification des objectifs et rechargement. Comparer les jours passés à l’heure d’été et à l’heure d’hiver.

## Statistiques v70

À chaque largeur mobile, vérifier que les lignes Séances et Séries restent entièrement dans les cartes Volume. Vérifier « 11 séries », « 2,8 / semaine » et « Objectif 25,7 » sans pourcentage pour 11 séries, 28 jours observés sur 30 et une cible de 6 par semaine. Vérifier 10 séries en 7 jours sur 28 dont 21 futurs (10 / semaine, Objectif 40), puis 6 en 3 jours sur 7 (6 / semaine, Objectif 10). Les semaines futures restent vides et une séance anticipée ne doit modifier aucun indicateur.

Dans la galerie et sur les deux vues Exercice, vérifier le premier point à gauche, les graduations de grands volumes, la sélection d’une séance antérieure et la comparaison par KPI. Tester deux séances le même jour, une première mesure et des semaines incomplètes.

## Statistiques v47

Exécuter `node scripts/check_stats.cjs` pour les règles RPE et les séances de même date. Le scénario `statistics` de `scripts/check_mobile.py` contrôle les trois niveaux, les cibles de période, le cumul des dépliages et le retour. Sur iPhone vérifier aussi les noms longs, le maintien de la période pendant le défilement, la sélection d’une semaine partielle, la restauration après retour, le passage à une période vide et la réouverture hors ligne.

## v49

Exécuter `node scripts/check_series.cjs` pour les valeurs par rang et les replis. Le scénario mobile contrôle les retours de section, les deux ajouts de série, les pieds des modales et l’annulation de l’export. Sur iPhone, vérifier aussi les bords de l’écran, le défilement dans la liste des modificateurs, la réduction des animations et la continuité du clavier lors de l’ajout.

## v52

Le scénario `library_selector` combine Groupe musculaire et Matériel, vérifie la présélection, le retour à tous les groupes et le toucher extérieur sur Créer. Vérifier la coche carrée en superset et le disque à gauche dans la liste blanche avec filet turquoise. Dans un menu sans titre, vérifier que le premier bouton reçoit le focus seulement après Tab. Dans Ajouter une routine, tester l’alignement des trois libellés courts et leur centrage avec un texte long. Vérifier le dépliage depuis le champ vers le haut et vers le bas. Dans la galerie, vérifier le blanc au focus sur Nom et Instructions et pendant l’ouverture du sélecteur. À 390 × 760 px, vérifier que 14 choix courts tiennent sans défilement et que 30 choix occupent 90 % de hauteur sur 60 % de largeur, dernier choix sélectionné visible. Tester la compression des boutons, des onglets, des cases, des radios, des tags mono, du calendrier et des menus, puis son absence avec Réduire les animations ou sur une action désactivée. Sur iPhone, tester aussi un toucher extérieur sur Annuler pendant l’ajout d’une routine. Le premier ferme la liste, le second annule l’ajout.

Vérifier que chaque champ source est masqué et associé à un seul bouton. Contrôler le lieu en séance et sa persistance, les pictogrammes de plan et routine, le choix du premier jour et du nombre de cycles, les filtres du Coach et les listes de la galerie. La désactivation et la modification programmatique du champ doivent se répercuter sans nouvelle écriture.

### Séance · ouverture des dialogues

Le scénario `session_dialogs` passe par le menu de séance puis Partager et par la sélection d’une routine puis Ajouter. Contrôler le focus sur le titre et Annuler. Pendant une lecture lente, le partage doit rester visible et annulable. Une réponse tardive ne rouvre pas le dialogue. Sur iPhone, tester aussi un toucher rapide en bord de bouton et la réouverture après rotation.

### Retour d’appui

Vérifier que l’action attend la fin du rebond, puis se déclenche une seule fois. La fermeture de la fenêtre ou la désactivation du bouton pendant le rebond doit annuler l’action. Essayer Entrée, Espace et deux touchers rapides. Avec réduction des animations, contrôler l’activation immédiate et l’absence de rebond du sélecteur. Vérifier les deux dates consécutives du calendrier de période, y compris deux fois le même jour. Dans « Boutons et saisie », vérifier les deux cases, les cinq radios, la symétrie et la grille de notes avant Matériel. Vérifier la sélection unique sur les deux lignes, le dernier rang aligné à gauche et le maintien du choix au second appui. Les tags multiples conservent leurs sélections indépendantes.

Exécuter `node scripts/check_press.cjs` puis le scénario mobile `press_feedback`. Maintenir « Routine » au-delà de 135 ms et vérifier la compression persistante sans chute. Sortir de la cible puis relâcher sans rebond ni ouverture de la bibliothèque. Dans la galerie, relâcher sur un bouton majeur et vérifier la chute suivie de deux rebonds décroissants. Vérifier aussi un appui rapide, deux appuis rapprochés, la touche Espace, l’annulation par défilement et une sortie de touche du clavier de séries sans saisie. Rejouer les ouvertures de modales et de listes.

### Synchronisation au relâchement · v61

Exécuter `node scripts/check_press.cjs` et le scénario mobile `press_feedback`. Dans le calendrier, le menu principal, les onglets, les tags, le sélecteur et la galerie, maintenir puis relâcher. Vérifier le départ du contour ou du fond à 40 ms et la fin avec le rebond à 220 ms. Sortir de la cible et vérifier l’absence de sélection. Tester aussi la désélection multiple, le mode de mouvement réduit et deux appuis rapides sur la même date en mode période.

### Dates et tags · v62

Dans la semaine et la modale du calendrier, ralentir le chargement de séance. Dès la fin du rebond, seule la nouvelle date doit rester sélectionnée, sans retour de couleur sur l’ancienne. Dans « Boutons et saisie », parcourir les quatre tags mono puis retoucher le dernier. Vérifier qu’un seul reste actif et que les choix multiples restent indépendants.

### Coach · Questionnaire

Lancer `python3 scripts/check_coach.py` avec le même Chromium que pour les contrôles mobiles. Les requêtes GitHub sont simulées. Vérifier séparément la reprise du brouillon, une note nulle, les douleurs, le jour indisponible, la confirmation de remplacement, le refus sur conflit et le blocage si le dépôt devient public. Sur iPhone, vérifier le défilement de la grille, la saisie multiligne et les changements de semaine à Paris.

Sur 320, 375, 390 et 430 px, vérifier que les onze notes tiennent sur deux lignes (6 + 5), de même largeur et de hauteur minimale 44 px. À 390 × 844, vérifier la fiche Genou sans défilement avant ouverture du clavier. Passer à Hanche puis revenir, contrôler le côté et les précisions, revenir à la grille et vérifier le résumé. Tester aussi la navigation dans Statistiques qui partage les cartes.

Dans check_coach.py, contrôler aussi le zéro explicite du cardio, le total de marche, la lecture des anciens bilans anticipés, le passage d’année, les sept journées dépliables et le décompte local des seules séries réalisées. Vérifier la lisibilité à 320, 375, 390 et 430 px.

### Séance et animations · v67

Vérifier sur une séance à plusieurs exercices le remplacement unique de la liste sans animation des séries existantes. Changer rapidement de date et contrôler la dernière séance et les historiques. Essayer les modales de partage, d’ajout de routine et du calendrier, puis une liste dans une modale. Vérifier le centrage, les actions et le focus. Ajouter une série sur les cartes et dans les deux éditeurs, puis depuis le chronomètre. Seule la nouvelle ligne se déplie. Passer à Fait, modifier une valeur sans nouvelle emphase, puis repasser à Prévu. Refaire avec les animations réduites.

### Validation de série · v68

Avec `node scripts/check_press.cjs`, vérifier les 440 ms, la vibration unique, sa préférence après rechargement, la galerie silencieuse et le refus de vibration. Sur appareil compatible, désactiver la vibration de validation et vérifier que l’alerte de fin de repos reste présente. Sans API, vérifier la mention « Navigateur incompatible » et le maintien de l’emphase visuelle.

### Changement de statut · v69

Avec le clavier en séance, enchaîner Fait, Prévu et Fait sur une série existante. Vérifier la coche de 900 ms, le rebond de 440 ms et le chronomètre lié à chaque validation. Contrôler que les mêmes lignes DOM restent en place, que l’historique choisi reste visible et que Prévu retire la coche. Répéter avec les animations réduites pour vérifier le repère fixe.

## Analyse de séance v71

Exécuter `node scripts/check_stats.cjs` et le scénario `session_analysis` de `scripts/check_mobile.py`. Contrôler une première séance, les trois records, une référence de lieu différent, les rangs mixtes, des échauffements en nombres différents, un RPE absent ou égal au seuil personnalisé, une séance intermédiaire sans série efficace, les dates futures, les cartes dépliables et le retour. Sur iPhone vérifier le défilement à une main et la fermeture hors ligne.

Vérifier que trois records passent avant deux, même si les gains sont plus faibles. Pour deux exercices ayant autant de records, vérifier le meilleur gain relatif, puis la stabilité des égalités et des exercices sans record. Placer un exercice inédit en tête de la séance pour vérifier son déplacement dans le bilan uniquement.


Sur la ligne des commentaires, ouvrir directement Analyse. Vérifier les cibles de 44 px, l’alignement juste avant « … » sans chevauchement, les icônes selon le [bilan](ux-rules.md#séance--analyse), puis la désactivation sur une date future et la restauration au retour.

### Images d’exercice

Exécuter `python3 scripts/check_images.py` avec le même Chromium que le contrôle mobile. Vérifier également sur iPhone la photothèque, la prise de vue, le refus de permission, la lecture hors réseau après mise à jour et le passage du ZIP via Fichiers vers une installation de test. Vérifier qu’annuler la fiche conserve l’image précédente.

## Statistiques sans RPE · v96

Avec `node scripts/check_stats.cjs` et `python3 scripts/check_mobile.py`, vérifier les séries faites sans RPE dans les objectifs musculaires, le graphique hebdomadaire de la fiche et le bilan. Mélanger RPE absent, vide, nul, sous le seuil, au seuil et série non faite. Contrôler le dénominateur de la moyenne et l’absence de 1RM ajusté sans RPE.

### Comparaisons et Update · v98

Avec `node scripts/check_stats.cjs`, vérifier les lieux différents, les types absents de chaque côté, la priorité du type de l’exercice et l’exclusion de deux types connus différents. Le scénario mobile contrôle le bilan et la largeur du bouton de date. Le serveur local de `check_update.py` simule une demande ancienne, une version inchangée, une interruption et une nouvelle version. Vérifier la fermeture du message, la conservation de la séance et le redémarrage hors ligne.
