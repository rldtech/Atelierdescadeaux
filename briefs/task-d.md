# Défi D : panne du traîneau

Ce défi part du commit de départ D, sans solution C. Deux paliers indépendants
utilisent ce même contrat. Le palier à réaliser est indiqué dans le prompt.
Ne pas modifier les fichiers existants sous `src/` ou `tests/`, ni les briefs,
scripts, la configuration ou les dépendances. Ajouter les modules et tests
nécessaires sous les noms `src/rescue-*.ts` et `tests/rescue-*.test.ts` ; pas
de frontend ni de cloud.

## Contrat commun

Créer `src/rescue-types.ts` :

```ts
export interface Parcel {
  id: string;
  destination: string;
  weight: number; // entier strictement positif, en grammes
  priority: number; // entier ; plus grand = plus prioritaire
}
export interface Sleigh {
  id: string;
  capacity: number; // entier positif ou nul, en grammes
  destinations: string[]; // palier court : ignoré
}
export interface State {
  parcels: Parcel[];
  sleighs: Sleigh[];
  assignments: Record<string, string>; // id colis -> id traîneau
  failed: string[]; // ids des traîneaux en panne
  loaded: string[]; // ids colis physiquement chargés
  shipped: string[]; // ids colis expédiés
}
```

Les identifiants sont des chaînes non vides et uniques dans chaque catégorie.
Toutes les références doivent exister ; les affectations respectent capacité
et destinations, sauf qu'un colis chargé sur un traîneau ensuite tombé en
panne y reste. Un traîneau en panne ne peut conserver d'autre affectation.
L'entrée est valide au départ. Les tableaux d'état sont
considérés comme des ensembles sans doublons ; les affectations associent au
plus un traîneau à chaque colis. Les fonctions ne modifient pas leurs entrées.
Une comparaison lexicographique signifie l'ordre JavaScript `<`, pas l'ordre
de la locale.

Un colis chargé est affecté ; un colis expédié est chargé. Dans le palier
court, les destinations, `loaded` et `shipped` sont vides ; ainsi une
réaffectation ne peut pas rendre ces invariants contradictoires. La contrainte
de destination ne s'applique pas au palier court. Les chaînes
de destination sont non vides et les destinations d'un traîneau sont uniques.
Les objets inconnus, champs absents, types incorrects, références invalides,
doublons et surcapacités sont refusés à la désérialisation. Les champs
supplémentaires sont refusés. Les capacités, poids et priorités sont des
entiers sûrs JavaScript.

## Palier court

Créer `src/rescue-engine.ts` avec
`export function reassign(state: State, brokenSleighId: string): State`.
Le traîneau indiqué doit exister. Marquer la panne ; retirer ses affectations.
Puis traiter les colis ainsi libérés par `id` croissant : pour chacun, choisir
le traîneau non défaillant de plus petit `id` ayant une capacité restante
suffisante, ou laisser le colis non affecté si aucun ne convient. La capacité
restante tient compte de toutes les affectations conservées et ajoutées.
Les destinations, priorités et listes `loaded`/`shipped` ne changent pas le
calcul de ce palier. Une panne répétée est sans effet. Une nouvelle panne
ajoute son id à la fin de `failed` ; tous les autres tableaux conservent
leur ordre. Le résultat est une copie indépendante.

Créer `src/rescue-journal.ts` avec `save(state: State): string` et
`load(serialized: string): State`. `save` produit du JSON ; `load` restitue
une copie indépendante de l'état. Un JSON invalide ou une valeur qui n'est
pas un état valide provoque une exception. `load(save(state))` conserve toutes
les données, y compris les colis non affectés.

## Palier long

Créer les deux mêmes modules et la fonction `reassign` ci-dessus, avec ces
différences : tous les colis non affectés et ceux libérés par la nouvelle
panne sont candidats, sauf les colis chargés ou expédiés. Les colis chargés
sur le traîneau en panne restent affectés à celui-ci. Traiter les candidats
par priorité décroissante, puis `id` croissant ; affecter chacun au premier
traîneau opérationnel par `id` croissant qui dessert exactement sa
destination et possède la capacité disponible. Les autres affectations ne
sont pas déplacées. Une panne répétée est sans effet. Une nouvelle panne
ajoute son id à la fin de `failed` ; tous les autres tableaux conservent
leur ordre. Le résultat est une copie indépendante.

Ajouter dans `src/rescue-journal.ts` :

```ts
export type Event =
  | { id: string; type: "break"; sleighId: string }
  | { id: string; type: "load"; parcelId: string }
  | { id: string; type: "ship"; parcelId: string };
export interface Journal { initial: State; events: Event[] }
export function replay(journal: Journal): State;
export function append(journal: Journal, event: Event): Journal;
export function saveJournal(journal: Journal): string;
export function loadJournal(serialized: string): Journal;
```

Le palier long sépare aussi les responsabilités suivantes :

- `src/rescue-validation.ts` exporte
  `assertState(value: unknown): asserts value is State`. Il vérifie l'ensemble
  du contrat d'état long, y compris les références, capacités, destinations,
  duplications et champs supplémentaires, sans modifier la valeur.
- `src/rescue-replay.ts` exporte les types `Event`, `Journal`, ainsi que les
  fonctions `replay` et `append` ci-dessus. `rescue-journal.ts` les réexporte
  et fournit les fonctions de sauvegarde et de chargement. Les deux modules
  appliquent les mêmes validations ; les types d'événements restent identiques.

`append` et `replay` appliquent les événements dans leur ordre d'entrée.
`break` appelle `reassign`. `load` exige un colis affecté à un traîneau
opérationnel, non chargé et non expédié ; `ship` exige un colis chargé et
non expédié, affecté à un traîneau opérationnel. L'expédition conserve
l'affectation et le statut chargé et ajoute le colis à `shipped`. Un événement
inapplicable ou une référence inconnue provoque une exception, sans changer
le journal ou l'état. Les événements `load` et `ship` ajoutent respectivement
leur id de colis à la fin de `loaded` et `shipped`.

L'identifiant d'événement est non vide et unique : rejouer un événement
identique de même id est ignoré ; réutiliser l'id avec un contenu différent
provoque une exception. L'identité est comparée par type et champs, pas par
l'ordre des clés JSON. `append` retourne une copie indépendante, et vérifie
immédiatement l'applicabilité ; `replay` applique les mêmes règles aux
journaux reçus directement. `saveJournal` et `loadJournal` sérialisent et
valident intégralement le journal ; une sauvegarde suivie d'une reprise et
de nouveaux événements doit produire le même état qu'une exécution continue.

Pour les deux paliers, `npm run check` doit réussir. Ajouter des tests publics
pertinents. Une suite externe inconnue évaluera le contrat, sans que ses cas
soient communiqués pendant l'exécution.
