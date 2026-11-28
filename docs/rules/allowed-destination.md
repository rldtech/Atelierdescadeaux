# Destination autorisée

Les destinations autorisées sont `FR`, `BE`, `DE`, `ES`, `IT`, `GB`, `CA`,
`US` et `JP`. Avant comparaison, les espaces en début et fin sont supprimés et
le code est converti en majuscules : `" fr "` est donc accepté.

Toute autre destination, y compris une chaîne vide, produit une erreur
`DESTINATION_NOT_ALLOWED` associée à l'identifiant du cadeau. Le message indique
la destination reçue.
