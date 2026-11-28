# Défi E — calibrage et résultats

## Pilote 1 : E-L à 12 modules

Session `206225d9-c6e0-4dfc-952a-6e738bec2e57`, commit de départ
`d9964ab0dfaf02829877fb8495fac4ebe7439d42`, modèle `gpt-6.1-terra`.
La première annonce de fin intervient après **6,7 minutes**. La validation
externe initiale échoue avec **215/216 cas**, malgré la réussite de
`npm run check` ; aucune modification protégée n'est détectée. Activité
cumulée : 6,2 minutes ; consommation rapportée : 19,26 AIU. Une reprise
standard a été demandée après cette validation, sans communiquer de cas caché.
Après reprise, la suite réussit **216/216** à 14,5 minutes du prompt initial ;
la seconde fin de tour est à 13,2 minutes. Ces durées comprennent les
attentes d'orchestration et ne remplacent pas la première annonce utilisée
pour le calibrage. Le compteur initial indiquait six interventions : la trace
contient une seule relance standard et cinq continuations autopilot
automatiques. La métrique a été corrigée ; les données et chronologies
initiales restent archivées avec une note de correction sur `run/E0`.

Le pilote est non compté et son annonce initiale est inférieure au seuil
de 20 minutes. Conformément au protocole, les tailles doivent être augmentées
du même facteur avant un nouveau pilote. Aucune comparaison solo-équipe ne
peut encore être conclue.

## Préparation du deuxième pilote

Facteur retenu : ×2, soit 4, 12 et 24 ateliers. Douze ateliers supplémentaires
ont été spécifiés avec une référence et une suite par module : 18 cas chacun,
sauf `vouchers` qui en compte 19. Les tailles et le validateur du commit
`d9964ab` restent ceux du pilote 1 : ne pas les utiliser pour le pilote 2.
Contrôles préalables en clone isolé : baseline E-L 0/433 ; référence
E-S 72/72, E-M 217/217, E-L 433/433 ; mutant E-L 432/433.
Empreinte SHA-256 du manifeste des 25 fichiers de suite :
`9a847db116cd6f5188315fc1e14ffd6f7892875f1a3204a2909bd3ac1f6f6d03`.
Le manifeste est constitué des lignes `nom:sha256` triées par nom, en UTF-8,
séparées par LF, avec un LF final.
