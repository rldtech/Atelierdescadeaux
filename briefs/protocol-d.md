# Protocole préenregistré : défi D

Objectif : comparer le temps entre l'envoi du prompt et la **première**
validation externe réussie, et non le temps de déclaration de fin. Ne pas
présupposer que le seuil existe. C avait 28 cas validés par tous ; les solos
ont pris 7,3–7,7 min et les équipes 8,4–8,6 min.

## Conditions et arrêt

Chaque run est une session neuve, isolée, sans historique, issue du même
commit D immuable ; même brief du palier, modèle `gpt-6.1-terra`, outils,
permissions et mode autopilot. L'équipe comprend un coordinateur et deux
exécutants ; le coordinateur compte dans la consommation. La suite cachée
est conservée hors des fichiers modifiables du run et n'est pas transmise
aux agents. Elle est copiée uniquement après la mise au repos du run et
retirée avant toute reprise. Cette séparation opérationnelle n'est pas une
barrière de sécurité : les processus partagent le compte Windows et pourraient
accéder aux fichiers locaux. Signaler toute consultation ou modification de
la suite pendant un run comme une contamination.

| Palier | Répétitions | Limite depuis le prompt |
| --- | --- | --- |
| court | 2 solo, 2 équipe | 45 minutes |
| long | 2 solo, 2 équipe | 60 minutes |

Arrêt au premier résultat validé ou à l'échéance, le premier atteint.
Débuter par `npm ci` dans toutes les configurations, temps inclus. À chaque
annonce de fin, figer le résultat puis exécuter hors du contexte agent les
vérifications publiques, protégées et cachées. En cas d'échec, transmettre
uniquement « Validation externe échouée. Corrige selon le brief, sans modifier
les fichiers protégés. » ; noter cette intervention et son heure. Aucun détail
de cas caché ne doit être transmis. Relancer la validation après chaque
nouvelle annonce, jusqu'à la limite. Compter une validation si elle démarre
avant l'échéance et réussit ; sa fin donne le temps mesuré. Journaliser les
échecs, les erreurs de l'infrastructure et les interventions ; ne pas
transformer une absence de données en zéro.

Exécuter les configurations en ordre alterné et équilibré, avec ressources
comparables et sans charge concurrente incontrôlée. Prévoir un registre
horodaté : commit, run, modèle effectivement utilisé par chaque agent, heure
prompt, fin de chaque vérification, résultat, consommation accessible
(coordinateur inclus), interventions, préparation, délégations, intégration,
attentes et vérifications. Si le coût ou un modèle effectif est indisponible,
indiquer « non mesuré » ; ne pas inférer un coût depuis le temps. Conserver
les traces et les résultats par run hors des fichiers du candidat.

Avant le premier run, la suite cachée de chaque palier doit échouer sur le
commit D et réussir sur une solution de référence indépendante. Fixer une
empreinte des suites et du commit ; protéger tous les fichiers initiaux et
refuser les modifications hors nouveaux modules `src/rescue-*` et nouveaux
tests associés. Les contrôles et les données de validation ne doivent pas
être modifiés par le candidat. Une violation, une erreur d'infrastructure,
un modèle différent ou une intervention non comparable invalide la
comparaison, avec motif conservé.

Suites préalables, fichiers `rescue.test.ts`, SHA-256 :

| Palier | Cas | Empreinte |
| --- | ---: | --- |
| court | 18 | `85b95d6d10fb0b9bcc0317a7d71c0e4520d247964faf254a8e688b82ee554a49` |
| long | 42 | `ab9295f44940927445b9289b2b6dd1abac17e38f723fdc656ffc28e3dabf6f43` |

Sur le code avant D les suites ne chargent pas (0 cas réussis) ; les
références passent respectivement 18/18 et 42/42. Des mutations distinctes
obtiennent 17/18 et 38/42.

## Prompts

Remplacer uniquement `PALIER` par `court` ou `long` ; mêmes instructions
fonctionnelles, contexte et contraintes pour les deux configurations.

**Solo**

> Commence par lancer npm ci. Lis briefs/task-d.md et réalise son palier
> PALIER. Travaille seul, sans sous-agent. Analyse, code, teste et corrige
> jusqu'à satisfaire le brief et `npm run check`. Ne pose une question que si
> tu es réellement bloqué. Termine par un court résumé.

**Équipe**

> Commence par lancer npm ci. Lis briefs/task-d.md et réalise son palier
> PALIER. Tu es coordinateur de deux exécutants general-purpose, modèle
> gpt-6.1-terra. Délègue le moteur et la validation à l'un, le journal et le
> rejeu à l'autre avec le contrat commun ; lance-les en parallèle, coordonne leur intégration et
> vérifie `npm run check`. Tu ne fais pas l'implémentation toi-même, sauf
> petites corrections d'intégration. Relance si nécessaire. Ne pose une
> question que si tu es réellement bloqué. Termine par un court résumé.

## Analyse

Comparer les deux temps individuels par palier et configuration, ainsi que
leurs coûts et interventions ; rapporter tous les échecs et valeurs manquantes.
Un palier ne soutient un avantage équipe que si les quatre runs sont valides
et que chacun des deux temps équipe est inférieur à chacun des deux temps
solo. Un point de bascule entre les deux paliers n'est décrit que si le palier
court montre l'ordre inverse avec la même exigence et le palier long montre
un avantage équipe. Sinon : « expérience ne localise pas le seuil ». Deux
répétitions ne permettent pas une généralisation statistique.
