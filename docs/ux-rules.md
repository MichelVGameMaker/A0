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
- Le chevron de séance replie les informations en laissant la date disponible. Le résumé tronqué conserve le texte intégral dans la modale. La durée reste informative.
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

## Navigation et calendrier

Réserver la place de la barre basse et la zone sûre iOS. Le clavier prend le relais quand il est visible. Le bouton Retour reste désactivé sans destination.

Le titre mensuel ouvre l’année. Les flèches et le balayage suivent la vue active. Choisir un mois affiche ses jours sans valider une date. Fermer sans toucher un jour conserve la sélection. Distinguer période consultée, date choisie et aujourd’hui. Garder les marqueurs indépendants dans la vue annuelle. Vérifier les limites de mois en heure locale et préserver les clés déjà enregistrées.
