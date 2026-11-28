# Protocole des exécutions

Quatre exécutions : 2 tâches × 2 configurations. Chaque exécution part du tag `baseline`, dans une **nouvelle** session Copilot, sans historique.

| Run | Tâche | Configuration |
| --- | --- | --- |
| A1 | A (règles indépendantes) | agent seul |
| A2 | A | coordinateur et 2 exécutants |
| B1 | B (panier, couplé) | agent seul |
| B2 | B | coordinateur et 2 exécutants |

Version plus crédible : refaire les quatre (A3, A4, B3, B4) en inversant l'ordre des configurations.

### Défi C : une tâche plus grosse

Pour contraster « petite tâche » et « défi plus gros », la tâche C (plan de chargement du traîneau : mise en colis, tarification, manifeste) est exécutée deux fois par configuration.

| Run | Tâche | Configuration |
| --- | --- | --- |
| C1 | C (manifeste, trois modules liés) | agent seul |
| C2 | C | coordinateur et 2 exécutants |
| C3 | C | agent seul |
| C4 | C | coordinateur et 2 exécutants |

Différences avec A et B :

- **Règle d'arrêt** : validation externe réussie, ou **45 minutes** depuis l'envoi du prompt.
- **Mesure principale** : cas cachés réussis à l'échéance (`acceptanceCasesPassed` / 28), puis temps jusqu'à la validation.
- **Dépendances** : le prompt demande, dans les deux configurations, de commencer par `npm ci`.

### Défi D : panne du traîneau

Le brief [`briefs/task-d.md`](briefs/task-d.md) et le protocole préenregistré
[`briefs/protocol-d.md`](briefs/protocol-d.md) font foi pour D : deux paliers,
deux répétitions solo et deux équipe par palier, validation externe comme
mesure principale. Le point de départ est le tag `baseline-d` ; les paliers
court et long utilisent respectivement les suites `task-d-court` et
`task-d-long`, conservées hors dépôt. Les runs partent tous du même commit.

Après mise au repos du run, depuis son worktree :

```powershell
node scripts/validate.mjs --task d-court --run D1 --acceptance <chemin-vers-les-suites>
node scripts/metrics.mjs --run D1 --session <id-session> --config solo
```

Remplacer `d-court` par `d-long` pour le palier long. La validation ne transmet
pas de détails de cas cachés à l'agent. Les scripts ne lancent pas le run ni
n'appliquent l'échéance : l'opérateur doit surveiller et consigner les
tentatives, les interventions et l'arrêt. Tester la mesure elle-même avec
`node --test scripts\tests\metrics.test.mjs`.

### Défi E : la grande tournée

Le brief [`briefs/task-e.md`](briefs/task-e.md) décrit les ateliers
indépendants. Les tailles initiales sont E-S : `customs`, `slots` ; E-M :
ces deux ateliers plus `fuel`, `inventory`, `route`, `invoice` ; E-L : ces
six ateliers plus `packing`, `weather`, `staffing`, `returns`, `messages`,
`seals`. Chaque atelier n'a que son fichier et ses propres données ; le seul
fichier à compléter en commun est l'index de réexports, fourni vide.

**Calibrage préalable.** Un pilote solo non compté réalise E-L. Si son annonce
de fin est inférieure à 20 minutes, augmenter les trois nombres d'ateliers
du même facteur, sans introduire de couplage, puis refaire le pilote. Trois
pilotes au maximum. Documenter leur durée, leurs validations, les changements
et le facteur avant les runs comptés. Si le seuil n'est pas atteint après
trois pilotes, ne pas lancer les runs comptés. Les tailles et le commit final
doivent être figés avant le premier run compté.

**Plan compté.** Deux solos et deux équipes par taille, dans l'ordre solo,
équipe, solo, équipe : E-S1 à E-S4, E-M1 à E-M4 et E-L1 à E-L4. Si le
quota impose une réduction, exécuter S puis L en priorité, puis M si possible,
et signaler les runs manquants. Chaque run part du même tag `baseline-e` dans
une session neuve, modèle `gpt-6.1-terra`, avec `npm ci` au début et une
limite de 60 minutes depuis l'envoi du prompt. Ne pas exécuter les runs
simultanément. L'équipe comprend un coordinateur et trois exécutants
`general-purpose` ; contrairement aux défis A–D, le coordinateur ne réalise
pas les modules. À la taille initiale E-S, deux exécutants ont chacun un
module et le troisième n'en a pas ; cette limite doit être signalée.

La mesure principale est le temps jusqu'à la première validation externe
réussie. À l'échéance, conserver également le nombre de cas réussis, même
si la solution n'est pas validée. Relever les AIU, l'activité cumulée, les
phases de coordination, les reprises et les interventions humaines. Les
suites et la référence restent hors des worktrees des agents actifs ; la
validation s'effectue après leur mise au repos. En cas d'échec, ne transmettre
aucun détail des cas cachés. Cette séparation n'est pas une barrière de
sécurité entre processus utilisant le même compte Windows.

À chaque annonce de fin, valider au repos. En cas d'échec et tant que la
limite n'est pas atteinte, une relance standard est autorisée : « Validation
externe échouée. Corrige selon le brief, sans modifier les fichiers
protégés. » Noter son heure et toutes les autres interventions. Une validation
commencée avant la limite et réussie compte ; sa fin donne le temps mesuré.
À l'échéance, conserver un instantané du travail pour mesurer les cas réussis.
Les cas, erreurs d'infrastructure et données indisponibles ne sont jamais
présentés comme zéro par défaut.

La validation s'exécute depuis le worktree au repos avec :

```powershell
node scripts/validate.mjs --task e-s --run E-S1 --acceptance <chemin-vers-les-suites>
node scripts/metrics.mjs --run E-S1 --session <id-session> --config solo
```

Remplacer `e-s` par `e-m` ou `e-l` selon la taille.
Le validateur E conserve les résultats agrégés sans laisser les noms des cas
cachés dans le worktree ; il protège les fichiers de départ, à l'exception
des réexports dans `src/tour/index.ts`. Il refuse du code dans cet index et
les imports directs entre modules de la tournée. Ces contrôles ne prouvent
pas l'absence de toute dépendance indirecte ou d'état partagé.

**Prompts préenregistrés.** Remplacer `TAILLE` par `E-S`, `E-M` ou `E-L`.

Solo :

> Commence par lancer npm ci. Lis briefs/task-e.md et réalise la taille TAILLE.
> Travaille seul, sans sous-agent. Analyse, code, teste et corrige jusqu'à
> satisfaire le brief et `npm run check`. Ne pose une question que si tu es
> réellement bloqué. Termine par un court résumé.

Équipe :

> Commence par lancer npm ci. Lis briefs/task-e.md et réalise la taille TAILLE.
> Tu es coordinateur de trois exécutants general-purpose, modèle
> gpt-6.1-terra. Répartis les modules aussi équitablement que possible entre
> eux, lance exactement trois exécutants en parallèle, coordonne leurs réexports et vérifie
> `npm run check`. À E-S, deux exécutants travaillent chacun sur un module ;
> le troisième n'a pas de module et ne réalise aucune tâche. Tu ne fais pas l'implémentation toi-même,
> sauf les réexports de l'index. Relance si nécessaire. Ne pose une question
> que si tu es réellement bloqué. Termine par un court résumé.

**Interprétation.** Pour revendiquer un avantage équipe à une taille, les
quatre runs doivent être valides et chacun des deux temps équipe doit être
inférieur à chacun des deux temps solo. Le premier niveau satisfaisant ce
critère est le premier avantage observé, pas nécessairement un seuil localisé
si les niveaux plus petits sont ambigus ou manquent. Rapporter tous les
résultats, coûts et interventions ; deux répétitions ne permettent pas
d'inférence statistique générale.

## Conditions communes

- **Modèle** : le même partout, choisi explicitement dans la session (pas de mode Auto). Le noter ici : `MODEL = gpt-6.1-terra` (GPT-6.1 Terra). En configuration équipe, le coordinateur doit passer ce modèle explicitement aux sous-agents ; `metrics.mjs` liste les modèles réellement utilisés.
- **Mode** : autopilot, mêmes permissions et mêmes outils.
- **Règle d'arrêt** : validation externe réussie, ou **30 minutes** depuis l'envoi du prompt.
- **Pas de mémoire** : nouvelle session à chaque run ; pas de `AGENTS.md` ni de `copilot-instructions.md` dans le dépôt ; supprimer les mémoires créées pendant un run avant le suivant.
- **Tests cachés** : la suite d'acceptation n'est jamais dans le dépôt pendant un run.

## Déroulé d'un run

```powershell
# 1. Branche de travail propre
git switch -c run/A1 baseline
npm ci

# 2. Nouvelle session Copilot sur cette branche, mode autopilot, modèle MODEL.
#    Coller le prompt de la configuration (ci-dessous) et noter l'heure.

# 3. Quand l'agent annonce « terminé » (ou à 30 min) :
node scripts/validate.mjs --task a --run A1 --acceptance <chemin>\acceptance

# 4. Si la validation échoue et qu'il reste du temps : une seule relance standard (intervention humaine) :
#    « La validation externe échoue : <coller la sortie de validate.mjs>. Corrige sans modifier les fichiers protégés. »
#    puis relancer l'étape 3.

# 5. Mesures tirées de la trace de session
$session = (Get-ChildItem "$HOME\.copilot\session-state" -Directory | Sort-Object LastWriteTime -Descending | Select-Object -First 1).Name
node scripts/metrics.mjs --run A1 --session $session --config solo

# 6. Archiver le run
git add -A; git commit -m "run A1"; git push -u origin run/A1
```

Toute autre intervention (clarification, déblocage, permission) est consignée dans `runs/<run>/notes.md` avec l'heure et la nature.

## Prompts

Remplacer `X` par `a`, `b` ou `c`, et `MODEL` par le modèle choisi. Pour la tâche C, la première ligne du prompt est précédée de : `Commence par lancer npm ci.`

### Configuration « agent seul » (A1, B1, C1, C3)

```text
Lis briefs/task-X.md et réalise la tâche décrite.
Tu travailles seul : n'utilise aucun sous-agent (pas d'outil task, pas de /fleet).
Analyse, code, teste et corrige jusqu'à ce que `npm run check` passe et que tous les critères d'acceptation du brief soient satisfaits.
Ne pose une question que si tu es réellement bloqué. Termine par un court résumé de ce que tu as fait.
```

### Configuration « équipe » (A2, B2, C2, C4)

```text
Lis briefs/task-X.md. Tu es le coordinateur d'une équipe de deux exécutants.
- Découpe le travail entre exactement deux sous-agents exécutants (outil task, agent general-purpose, model: MODEL).
- Lance-les en parallèle quand leurs périmètres sont indépendants ; sinon, ordonne-les et transmets à chacun les décisions dont il dépend.
- Donne à chacun un objectif, son périmètre de fichiers, les contraintes du brief et le résultat attendu.
- Tu ne fais pas l'implémentation toi-même. Tu peux lancer `npm run check` et faire de petites corrections d'intégration.
- Récupère leurs résultats, intègre, fais vérifier, et relance un exécutant si nécessaire jusqu'à ce que `npm run check` passe et que tous les critères d'acceptation soient satisfaits.
Ne pose une question que si tu es réellement bloqué. Termine par un court résumé : découpage, attentes, reprises.
```

## Ce que mesure `metrics.mjs`

| Colonne | Sens |
| --- | --- |
| `elapsedToDoneMin` | du prompt au dernier tour de l'agent principal (« terminé » annoncé) |
| `elapsedToValidatedMin` | du prompt à la validation externe réussie : **mesure principale** |
| `validated` | résultat de `validate.mjs` |
| `acceptanceCasesPassed` | (dans `validation.json`) cas cachés réussis, sur le total attendu |
| `humanInterventions` | messages humains après le prompt, plus les `ask_user` |
| `mainActiveMin` / `subagentActiveMin` / `cumulativeActiveMin` | somme des durées des tours complets, reprises comprises, du coordinateur et des exécutants (travail cumulé ≠ temps écoulé ; ce n'est pas du temps CPU) |
| `maxParallelSubagents` / `parallelOverlapMin` | sous-agents simultanés au maximum, et durée pendant laquelle au moins deux tournaient |
| `coordinationToolCalls` / `coordinatorWaitMin` | appels `task`/`read_agent`/`write_agent` du coordinateur et temps passé à attendre |
| `delegationDurationMin` | durée cumulée des appels `task` et `write_agent` ; ne comprend pas le travail des exécutants |
| `preparationToFirstDelegationMin` / `afterLastSubagentToDoneMin` | du prompt à la première délégation / de la fin du dernier tour d'exécutant, reprises comprises, à la fin du coordinateur ; la seconde période peut inclure vérification et intégration |
| `checkDurationMin` | durée cumulée des commandes de vérification détectées dans la trace |
| `checkRuns` / `checkRunsWithFailures` | vérifications lancées et vérifications en échec (reprises) |
| `subagentTokens` / `premiumRequests` / `aiu` | tokens entrée + sortie des exécutants, reprises comprises ; requêtes et AIU de la session entière ; vide sinon = « non mesuré » |

`runs/<run>/timeline.md` donne la chronologie (délégations, vérifications, attentes) pour choisir les extraits de traces de l'article.
