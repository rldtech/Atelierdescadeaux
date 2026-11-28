# L'atelier des cadeaux 🎁

Un dépôt minuscule qui sert de terrain d'expérience pour une question simple : **quand plusieurs agents IA travaillent sur une tâche de développement, le travail en parallèle compense-t-il le temps passé à les coordonner ?**

Article associé : *Advent of Tech 2026, Onepoint* (lien ajouté à la publication).

## Le code

- `src/gift.ts` : un cadeau a un poids et une destination.
- `src/zones.ts` : zones de livraison et tarifs.
- `src/shipping.ts` : frais de livraison d'un cadeau.
- `src/checkout.ts` et `src/receipt.ts` : devis et reçu d'un chargement de traîneau.
- `src/rules/` : mécanisme de validation (sans règles au départ).

```bash
npm ci
npm run check   # typecheck et tests
```

## L'expérience

| | Tâche A : plutôt indépendante | Tâche B : plus couplée | Défi C : plus gros |
| --- | --- | --- | --- |
| Brief | [`briefs/task-a.md`](briefs/task-a.md) : deux règles de validation | [`briefs/task-b.md`](briefs/task-b.md) : frais par panier | [`briefs/task-c.md`](briefs/task-c.md) : plan de chargement du traîneau |
| Couplage | deux fichiers séparés, une seule ligne d'intégration | calcul, devis, reçu et tests évoluent ensemble | trois modules reliés par des types imposés, nombreux cas limites |

Deux configurations, même brief, même modèle, même point de départ (tag `baseline`) :

1. **agent seul** ;
2. **coordinateur et deux exécutants** (trois agents au total).

Le protocole complet, les prompts exacts et la règle d'arrêt sont dans [`RUNS.md`](RUNS.md). Chaque exécution est archivée sur une branche `run/<id>` avec sa validation, ses métriques et sa chronologie dans `runs/<id>/`.

Le défi D « panne du traîneau », à deux paliers, est décrit dans
[`briefs/task-d.md`](briefs/task-d.md) et son protocole préenregistré dans
[`briefs/protocol-d.md`](briefs/protocol-d.md). Il n'établit aucun point de
bascule tant que les exécutions n'ont pas été réalisées et validées.

- `scripts/validate.mjs` lance `npm run check`, puis une suite d'acceptation **cachée** (inconnue des agents), et vérifie que les fichiers protégés n'ont pas bougé.
- `scripts/metrics.mjs` extrait les mesures de la trace de session Copilot : temps écoulé, activité cumulée, parallélisme, coordination, reprises.

La suite d'acceptation est publiée sur la branche `acceptance` une fois les exécutions terminées.

> Huit exécutions (A et B une fois, C deux fois par configuration) permettent de raconter des observations, pas d'établir qu'une architecture est supérieure en général.
