# Correction des métriques E0

Les continuations synthétiques autopilot ont été exclues du décompte des
messages d'intervention : la reprise comporte une relance standard, et non six
interventions. Les cinq autres messages étaient des continuations automatiques.
Les métriques et chronologies initiales sont conservées sous les noms
`metrics-initial.json` et `timeline-initial.md`.

La première mesure E0 a été recalculée sur la trace limitée à sa première
validation afin de ne pas y inclure la reprise : annonce 6,7 min, 215/216,
aucune intervention et 19,26 AIU. La reprise reste à 13,2 min pour sa dernière
annonce, puis 14,5 min pour la validation réussie, avec une relance et
29,84 AIU. Les validations externes et les temps écoulés ne sont pas modifiés.
