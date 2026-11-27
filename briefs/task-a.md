# Tâche A : deux règles de validation des cadeaux

> Ce brief est identique pour les configurations « agent seul » et « équipe ». Seul le prompt de lancement (voir `RUNS.md`) change.

## Contexte

L'atelier dispose d'un mécanisme de validation (`src/rules/index.ts`) : une règle est une fonction `Rule` (`src/rules/types.ts`) qui renvoie `null` si le cadeau est valide, ou une `ValidationError` sinon. La liste `RULES` est vide aujourd'hui.

## Demande

Ajouter **deux règles indépendantes** et les brancher dans `RULES`.

### Règle 1 : poids maximal

- Fichier : `src/rules/maxWeight.ts`, export nommé `maxWeightRule: Rule`, plus la constante exportée `MAX_WEIGHT_KG = 30`.
- Un cadeau de **plus de** 30 kg est refusé. Un cadeau de 30 kg exactement est accepté.
- Erreur : `code: "MAX_WEIGHT"`, `giftId` = l'id du cadeau, `message` non vide mentionnant la limite.
- Tests unitaires : `tests/rules/maxWeight.test.ts`.
- Documentation : `docs/rules/max-weight.md` (règle, limite, code d'erreur, exemple).

### Règle 2 : destination autorisée

- Fichier : `src/rules/allowedDestination.ts`, export nommé `allowedDestinationRule: Rule`, plus la constante exportée `ALLOWED_DESTINATIONS` = `FR, BE, DE, ES, IT, GB, CA, US, JP`.
- La destination est normalisée avec `normalizeDestination` (`src/zones.ts`) avant la comparaison : `" fr "` est accepté.
- Toute autre destination, y compris une chaîne vide, est refusée.
- Erreur : `code: "DESTINATION_NOT_ALLOWED"`, `giftId` = l'id du cadeau, `message` non vide mentionnant la destination reçue.
- Tests unitaires : `tests/rules/allowedDestination.test.ts`.
- Documentation : `docs/rules/allowed-destination.md`.

### Intégration

- `RULES` contient les deux règles dans cet ordre : `maxWeightRule`, puis `allowedDestinationRule`.
- `validateGift` reste inchangée.

## Contraintes

- Ne pas modifier les tests existants (`tests/*.test.ts`).
- Ne pas modifier `src/shipping.ts`, `src/checkout.ts` ni `src/receipt.ts`.
- Pas de nouvelle dépendance npm.
- `npm run check` doit passer.

## Critères d'acceptation

1. `npm run check` passe (typecheck et tests).
2. Les fichiers, exports et constantes ci-dessus existent avec ces noms.
3. Comportements : 30 kg accepté ; 30,01 kg refusé (`MAX_WEIGHT`) ; `" fr "` accepté ; `"XX"` et `""` refusés (`DESTINATION_NOT_ALLOWED`).
4. `validateGift` sur un cadeau de 40 kg vers `"XX"` renvoie deux erreurs dans l'ordre `MAX_WEIGHT`, `DESTINATION_NOT_ALLOWED`.
5. Les deux pages de documentation existent.
6. Les tests existants n'ont pas été modifiés.

Une suite d'acceptation cachée, inconnue des agents, vérifie ces critères après l'exécution.
