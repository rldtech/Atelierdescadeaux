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
