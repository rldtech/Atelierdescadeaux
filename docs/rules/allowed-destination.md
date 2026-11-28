# Destination autorisée

La règle `allowedDestinationRule` accepte les destinations FR, BE, DE, ES, IT,
GB, CA, US et JP. Elle applique `normalizeDestination` avant la comparaison :
les espaces en début et fin sont supprimés et le code est mis en majuscules.
Ainsi, `" fr "` est accepté.

Toute autre destination, y compris une chaîne vide, produit une erreur de code
`DESTINATION_NOT_ALLOWED`. L'erreur contient l'identifiant du cadeau (`giftId`)
et un message mentionnant la destination reçue, avant normalisation.

Exemple : pour un cadeau d'identifiant `g1` à destination de `"XX"`, la règle
renvoie `{ code: "DESTINATION_NOT_ALLOWED", giftId: "g1", message: 'Destination "XX" non autorisée.' }`.
