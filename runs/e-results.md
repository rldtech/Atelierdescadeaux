# Défi E — résultats

| Pilote | Modules E-L | Première annonce | Validation | Cas | AIU | Activité cumulée | Relances |
| --- | ---: | ---: | ---: | --- | ---: | ---: | ---: |
| E0 | 12 | 6,7 min | 14,5 min après reprise | 216/216 | 29,84 | 11,4 min | 1 |
| E0-2 | 24 | 7,0 min | 9,5 min | 433/433 | 24,16 | 6,6 min | 0 |

E0 a d'abord échoué à 215/216 ; sa première annonce, et non la reprise,
est retenue pour le calibrage. Les cinq continuations autopilot synthétiques
comptées initialement comme interventions ne sont pas des relances : les
valeurs initiales et la correction sont conservées sur `run/E0`.

La suite du deuxième pilote compte 433 cas : 23 modules ont 18 cas et
`vouchers` en a 19. En clone isolé, baseline 0/433, référence 433/433 et
mutant 432/433. Le manifeste des 25 fichiers de suite, lignes `nom:sha256`
triées, UTF-8 et LF final, a pour SHA-256
`9a847db116cd6f5188315fc1e14ffd6f7892875f1a3204a2909bd3ac1f6f6d03`.

Les 2,5 min entre l'annonce et la validation d'E0-2 comprennent l'attente de
l'opérateur et les contrôles ; elles ne sont ni du travail d'agent ni de la
coordination. Archives privées : `run/E0` (commit `9139836`) et `run/E0-2`
(commit `3f69cff`).

**Modification du protocole avant les runs comptés :** le 28 novembre 2026,
l'utilisateur abandonne le seuil de 20 minutes et le troisième pilote après
les annonces de 6,7 et 7,0 minutes. La base figée est le commit
`f8f6b5604fe817cd3747618fe340a6bbb6f84b2e`, tag `baseline-e2`, avec
4/12/24 modules. Les travaux amorcés pour 6/18/36, notamment `ledger` et
`batches`, ne font pas partie de cette base. La mention contraire du
calibrage dans le fichier `RUNS.md` de la base historique est donc dépassée ;
le reste de son protocole E est conservé. Cette modification a été inscrite
localement avant le premier run, mais cette inscription n'était pas encore
commise à ce moment-là. Le tag local préexistant `baseline-e` pointe lui aussi
sur ce commit et n'a pas été déplacé ; le validateur historique utilise ce
nom pour ses protections, tandis que le tag publié pour cette expérience est
`baseline-e2`.

Douze runs sont prévus, séquentiellement : E-S1 à E-S4, E-M1 à E-M4,
E-L1 à E-L4, dans l'ordre solo, équipe, solo, équipe à chaque taille.
L'équipe compte un coordinateur et trois exécutants (répartition 2/1/1
pour E-S). Limite : 60 minutes par run. La mesure principale est le temps
jusqu'à la première validation externe réussie. Chaque taille n'établit un
avantage que si les deux équipes valides sont plus rapides que les deux
solos valides ; un niveau inférieur ambigu empêche de localiser précisément
le point de bascule. Les délais de l'opérateur et d'infrastructure sont
distingués du travail des agents.

## Runs comptés

| Run | Configuration | Première annonce | Validation | Cas | AIU | Activité cumulée | Préparation | Recouvrement parallèle | Reprises | Interventions |
| --- | --- | ---: | ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| E-S1 | Solo | 3,3 min | 8,0 min | 72/72 | 20,27 | 5,3 min | — | — | 1 | 1 |
| E-S2 | Équipe | 4,3 min | 6,1 min | 72/72 | 30,06 | 9,3 min | 1,1 min | 2,5 min | 0 | 0 |
| E-S3 | Solo | 3,5 min | 4,6 min | 72/72 | 12,73 | 3,4 min | — | — | 0 | 0 |
| E-S4 | Équipe | 5,5 min | 6,9 min | 72/72 | 31,28 | 12,2 min | 0,9 min | 3,1 min | 2 | 0 |
| E-M1 | Solo | 5,3 min | 7,5 min | 217/217 | 17,77 | 5,1 min | — | — | 0 | 0 |
| E-M2 | Équipe | 7,6 min | 8,0 min | 217/217 | 43,83 | 14,4 min | 1,3 min | 3,7 min | 2 | 0 |
| E-M3 | Solo | 5,0 min | 5,4 min | 217/217 | 21,69 | 4,9 min | — | — | 0 | 0 |
| E-M4 | Équipe | 4,6 min | 5,1 min | 217/217 | 34,62 | 9,9 min | 1,1 min | 2,8 min | 0 | 0 |
| E-L1 | Solo | 7,3 min | 8,3 min | 433/433 | 25,53 | 7,2 min | — | — | 0 | 0 |
| E-L2 | Équipe | 5,6 min | 6,1 min | 433/433 | 37,67 | 11,9 min | 1,4 min | 3,0 min | 0 | 0 |
| E-L3 | Solo | 6,9 min | 7,3 min | 433/433 | 24,37 | 6,8 min | — | — | 0 | 0 |
| E-L4 | Équipe | 6,7 min | 7,2 min | 433/433 | 40,99 | 17,5 min | 1,0 min | 3,7 min | 0 | 0 |

Tous les runs sont validés avant 60 minutes. La colonne « reprises » compte
les relances d'exécutants par le coordinateur ou la relance standard externe
pour E-S1 ; elle ne compte pas les vérifications publiques relancées par un
même agent. Les cas affichés sont ceux de la première validation réussie.

E-S1 : première validation 68/72 et index non conforme ; une relance
standard, sans détails de cas cachés, mène à 72/72. L'agent a pu lire les
résultats agrégés enregistrés dans son worktree après cette première
validation ; ce ne sont pas des détails de cas. La fin de la reprise est
annoncée à 6,7 min, avant validation à 8,0 min ; cet intervalle comprend
de l'attente opérateur et ne représente pas uniquement le travail d'agent.
Archive : `run/E-S1`, commit `93b4012`.

E-S2 : trois délégations à +1,1 min, fin des exécutants à +3,3 et +3,7 min,
vérification du coordinateur à +3,8 min. La validation à +6,1 min inclut
l'attente opérateur après l'annonce à +4,3 min. Archive : `run/E-S2`,
commit `bb071fd`.

E-S3 : validation au premier essai. Archive : `run/E-S3`, commit `70e1d7b`.

E-S4 : trois délégations à +0,9 min et deux reprises d'exécutants à +4,5 min.
Archive : `run/E-S4`, commit `c590a57`. Les validations équipe de 6,1 et
6,9 min ne sont pas toutes deux plus rapides que le solo E-S3 à 4,6 min :
le critère d'avantage équipe n'est pas satisfait à E-S.

E-M1 : validation au premier essai ; l'intervalle de 2,2 min entre annonce
et validation inclut l'attente de l'opérateur. Archive : `run/E-M1`,
commit `3258cb1`.

E-M2 : trois délégations à +1,3 min, deux reprises à +5,5 min, validation
au premier essai. Archive : `run/E-M2`, commit `170e337`.

E-M3 : validation au premier essai, après un contrôle public échoué puis
corrigé pendant le run. Archive : `run/E-M3`, commit `b3a1d70`.

E-M4 : trois délégations à +1,1 min, contrôle du coordinateur à +4,3 min,
validation au premier essai. Archive : `run/E-M4`, commit `5b33b2f`.
L'équipe E-M4 est plus rapide que les deux solos, mais E-M2 ne l'est pas :
le critère d'avantage équipe n'est pas satisfait à E-M.

E-L1 : validation au premier essai. Archive : `run/E-L1`, commit `cf3af61`.

E-L2 : trois lots de huit modules délégués à +1,4 min, dernier exécutant
terminé à +5,3 min, validation au premier essai. Archive : `run/E-L2`,
commit `fcf673e`.

E-L3 : validation au premier essai. Archive : `run/E-L3`, commit `fd8ba6d`.

E-L4 : trois délégations à +1,0 min, dernier exécutant terminé à +5,0 min,
vérification finale à +6,2 min. Archive : `run/E-L4`, commit `c8e8be8`.

## Conclusion et limites

À E-L, les deux équipes (6,1 et 7,2 min) ont un temps validé inférieur
aux deux solos (7,3 et 8,3 min), contrairement à E-S et E-M : E-L est donc
le premier avantage observé selon la règle préenregistrée. Ce n'est pas un
seuil précisément établi : E-M est mixte et seulement deux répétitions par
configuration ont été réalisées. Les 24 modules sont volontairement
indépendants, une condition favorable au parallélisme.

La marge entre E-L4 et E-L3 est de seulement 9,7 secondes avant arrondi.
La validation inclut une attente opérateur variable : entre la dernière
annonce et la validation, 28,1 s pour E-L3 contre 29,1 s pour E-L4, et
jusqu'à 132,6 s sur l'ensemble des runs. À partir de E-M2, la surveillance
de fin de trace a réduit ce délai ; cette modification opérationnelle
n'était pas aléatoire et limite la comparaison entre runs. Ces délais ne
sont ni du travail d'agent ni de la coordination. Les temps d'annonce ne
remplacent pas la mesure validée.

Les équipes E-L ont utilisé 37,67 et 40,99 AIU, contre 25,53 et 24,37
pour les solos, et une activité cumulée supérieure. Les mesures d'activité
sont des durées cumulées de tours, pas des durées CPU. L'arrêt du calibrage
avant 20 minutes est une décision de l'utilisateur, pas la démonstration
que le calibrage initial a réussi. Le validateur contrôle les imports directs
et l'index, sans prouver l'absence de toute dépendance indirecte.
