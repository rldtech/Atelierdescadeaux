# Défi D : résultats

Huit sessions locales, séquentielles, modèle effectivement observé
`gpt-6.1-terra`, commit initial `2784b9c9cee42fcca955b4f1363a09553ad93def`
(tag local `baseline-d`). Les validations externes ont toutes réussi au premier
essai, sans intervention humaine.

| Run | Palier | Configuration | Validation (min) | Cas | AIU | Activité cumulée (min) | Branche locale | Commit |
| --- | --- | --- | ---: | --- | ---: | ---: | --- | --- |
| D1 | court | solo | 4,5 | 18/18 | 8,88 | 3,4 | `rldtech-d1-court-solo` | `8f46979` |
| D2 | court | équipe | 4,1 | 18/18 | 18,59 | 5,0 | `rldtech-d2-court-equipe` | `fdecb39` |
| D3 | court | équipe | 4,2 | 18/18 | 17,78 | 5,7 | `rldtech-d3-court-equipe` | `06cc018` |
| D4 | court | solo | 4,0 | 18/18 | 8,40 | 2,9 | `rldtech-d4-court-solo` | `ae5bc45` |
| D5 | long | équipe | 10,5 | 42/42 | 31,95 | 13,2 | `rldtech-d5-long-equipe` | `3aa9183` |
| D6 | long | solo | 5,7 | 42/42 | 11,06 | 4,4 | `rldtech-d6-long-solo` | `16abea4` |
| D7 | long | solo | 4,4 | 42/42 | 13,69 | 3,2 | `rldtech-d7-long-solo` | `c016637` |
| D8 | long | équipe | 7,8 | 42/42 | 25,25 | 9,8 | `rldtech-d8-long-equipe` | `2899ab8` |

Le temps principal va du prompt à la fin de la première validation externe.
L'AIU est la consommation rapportée pour toute la session, coordinateur et
exécutants compris ; la somme des enregistrements de chaque agent correspond
au compteur final de chaque run. Ce n'est pas un coût monétaire.
L'activité cumulée somme les durées des tours complets de tous les agents,
reprises comprises : ce n'est ni du temps CPU ni du temps écoulé.

## Coordination

| Run équipe | Préparation (min) | Appels de délégation (min) | Recouvrement exécutants (min) | Dernier tour exécutant → fin coordinateur (min) | Vérifications cumulées (min) |
| --- | ---: | ---: | ---: | ---: | ---: |
| D2 | 1,2 | 0,2 | 1,2 | 0,4 | 0,9 |
| D3 | 1,1 | 0,2 | 1,6 | 0,3 | 0,9 |
| D5 | 1,7 | 0,4 | 3,6 | 0,8 | 3,7 |
| D8 | 1,3 | 0,3 | 2,4 | 0,5 | 1,9 |

Préparation : prompt jusqu'au premier appel `task`. Délégation : somme des
durées d'appels `task` et `write_agent`. Les vérifications sont la somme des
commandes détectées dans les traces de tous les agents. Le temps après le
dernier tour d'exécutant comprend éventuellement intégration et vérification ;
l'intégration ne peut pas être isolée précisément, notamment lorsqu'elle
chevauche les travaux délégués. Les phases ne sont pas additives. D5 et D8
comprennent des reprises d'exécutants ; elles sont incluses dans les
durées corrigées.

## Interprétation et limites

Les temps courts se chevauchent : aucun avantage équipe ne satisfait le
critère préenregistré. Sur le long, les deux équipes sont plus lentes que les
deux solos. **L'expérience ne localise pas de point de bascule.**

La cible de dimensionnement du palier long était un solo d'au moins 20–25 min :
les annonces de fin solo interviennent après 4,9 et 3,3 min. Ce palier ne
représente donc pas la charge visée ; l'absence de bascule ne démontre pas
qu'elle n'existe pas à une charge supérieure.

La validation a été déclenchée manuellement après notification de repos.
L'écart entre dernière fin de tour et validation varie de 26 à 63 secondes
(D1 54, D2 32, D3 26, D4 56, D5 46, D6 45, D7 63, D8 47). Il inclut
l'attente d'opérateur et l'exécution des tests, et pèse particulièrement sur
les comparaisons courtes. Les deux répétitions ne permettent pas d'inférence
statistique générale.

Les suites sont restées hors des worktrees des agents jusqu'à leur repos,
mais tous les processus partageaient un compte Windows : ce n'est pas une
isolation de sécurité. Leurs empreintes avant et après l'expérience sont
identiques.
Les suites passent respectivement 18/18 et 42/42 sur la référence ; sur la
baseline leurs modules ne chargent pas (0 cas réussis). Deux mutations
obtiennent 17/18 et 38/42. Ces contrôles ne prouvent pas l'exhaustivité des
suites.

Les validations et les métriques initiales et corrigées sont conservées sous
`runs/D1/` à `runs/D8/` sur leurs branches respectives, avec leurs
chronologies. Une correction après les runs inclut les reprises dans les
durées d'exécutants et ajoute la mesure de délégation ; elle ne change ni les
temps de validation ni les AIU.

## Reproduire les contrôles préalables

Dans un clone temporaire distinct, vérifier `baseline-d`, installer les
dépendances avec `npm ci`, puis lancer `scripts/validate.mjs` pour les deux
paliers avec la racine externe d'acceptation. La référence est conservée à
côté des suites, sous `reference-d/` : copier `reference-d/src/rescue-*.ts`
dans `src/` du clone pour vérifier le palier long, puis remplacer les deux
fichiers du même nom par `reference-d/short/rescue-*.ts` pour le palier court.
Ne pas copier la référence ni les suites dans un worktree d'agent actif.
