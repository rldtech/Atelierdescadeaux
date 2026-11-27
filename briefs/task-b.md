# Tâche B : frais de livraison par panier

> Ce brief est identique pour les configurations « agent seul » et « équipe ». Seul le prompt de lancement (voir `RUNS.md`) change.

## Contexte

Aujourd'hui, `quote()` (`src/checkout.ts`) calcule les frais de chaque cadeau séparément avec `shippingCost()` (`src/shipping.ts`), puis `formatQuote()` (`src/receipt.ts`) imprime une ligne par cadeau. Le traîneau voyage pourtant par zone : on veut facturer **un panier**.

## Demande

### 1. Calcul par panier (`src/shipping.ts`)

Ajouter et exporter :

```ts
export interface BasketCost {
  /** Frais par zone, avant remise, arrondis au centime. Seules les zones présentes figurent. */
  byZone: Partial<Record<Zone, number>>;
  subtotal: number; // somme de byZone
  discount: number; // remise panier, positive ou 0
  total: number;    // subtotal - discount, arrondi au centime
}

export function basketShippingCost(gifts: Gift[]): BasketCost;
```

Règles :

- Les cadeaux sont regroupés par zone (`zoneOf`).
- Pour chaque zone présente : **un seul** forfait `base`, plus `perKg` × **poids total** des cadeaux de la zone. Arrondi au centime par zone.
- À partir de **3 cadeaux** dans le panier, toutes zones confondues : remise de **10 %** du `subtotal`, arrondie au centime.
- Panier vide : tout vaut 0 et `byZone` vaut `{}`.
- Un poids nul, négatif ou non fini lève une `RangeError`, comme aujourd'hui.
- `shippingCost(gift)` reste exporté et renvoie la même valeur que `basketShippingCost([gift]).total`.

### 2. Devis (`src/checkout.ts`)

`quote(gifts)` utilise désormais `basketShippingCost`. Le type `Quote` devient :

```ts
export interface Quote {
  giftCount: number;
  byZone: Partial<Record<Zone, number>>;
  subtotal: number;
  discount: number;
  total: number;
}
```

Le type `QuoteLine` et le champ `lines` disparaissent.

### 3. Reçu (`src/receipt.ts`)

`formatQuote(q)` imprime :

1. une ligne par zone présente, dans l'ordre `HOME`, `EU`, `NA`, `WORLD` : `HOME: 4.50 €` ;
2. si `discount > 0` : `Remise panier: -2.65 €` ;
3. `Total: 23.85 €`.

Les lignes sont séparées par `\n`. Les montants utilisent `euros()`.

### 4. Tests

Mettre à jour les tests existants touchés par le changement d'API et ajouter des tests couvrant le regroupement par zone, la remise et le panier vide.

## Contraintes

- Ne pas modifier `src/zones.ts` (tarifs et zones) ni `src/rules/`.
- Pas de nouvelle dépendance npm.
- `npm run check` doit passer.

## Critères d'acceptation

1. `npm run check` passe (typecheck et tests).
2. `basketShippingCost` et `quote` respectent les signatures ci-dessus.
3. Panier `[FR 1 kg, FR 2 kg]` : `byZone = { HOME: 4.5 }`, pas de remise, total 4,50.
4. Panier `[FR 1 kg, DE 2 kg, US 1,5 kg]` : `byZone = { HOME: 3.5, EU: 8, NA: 15 }`, subtotal 26,50, remise 2,65, total 23,85.
5. Panier vide : total 0, `byZone = {}`.
6. `shippingCost` d'un seul cadeau ne change pas.
7. Le reçu du panier du critère 4 est exactement :

   ```text
   HOME: 3.50 €
   EU: 8.00 €
   NA: 15.00 €
   Remise panier: -2.65 €
   Total: 23.85 €
   ```

Une suite d'acceptation cachée, inconnue des agents, vérifie ces critères après l'exécution.
