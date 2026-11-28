# Tâche C : plan de chargement du traîneau

> Ce brief est identique pour les configurations « agent seul » et « équipe ». Seul le prompt de lancement (voir `RUNS.md`) change.
> Cette tâche part du code de départ (`baseline`) : elle ne suppose pas que les tâches A ou B ont été faites.

## Contexte

Aujourd'hui, l'atelier facture chaque cadeau séparément (`shippingCost`, `quote`, `formatQuote`). Le traîneau voyage pourtant en **colis** : on regroupe les cadeaux d'une même zone dans des colis de 10 kg au plus, puis on facture les colis. On veut un **manifeste de chargement** : les colis, leur prix, les cadeaux refusés, et un texte imprimable.

Le travail se découpe en trois modules, reliés par les types ci-dessous. Les types et signatures sont imposés.

## 1. Le cadeau peut être fragile (`src/gift.ts`)

Ajouter un champ optionnel à `Gift` :

```ts
fragile?: boolean; // absent ou false : cadeau ordinaire
```

## 2. Mise en colis (`src/packing.ts`, nouveau)

```ts
export const PARCEL_MAX_KG = 10;

export interface Parcel {
  id: string;          // "HOME-1", "EU-2"…
  zone: Zone;
  giftIds: string[];   // dans l'ordre où les cadeaux ont été placés
  weightKg: number;    // somme des poids en grammes entiers (Math.round(kg * 1000) par cadeau), divisée par 1000
  fragile: boolean;    // true si le colis contient des cadeaux fragiles
  oversize: boolean;   // true si le colis contient un cadeau de plus de 10 kg
}

export function packParcels(gifts: Gift[]): Parcel[];
```

Règles, dans l'ordre :

1. Si un cadeau a un poids nul, négatif ou non fini, `packParcels` lève une `RangeError` (comme `assertValidWeight`).
2. Les cadeaux sont répartis par zone (`zoneOf`). Dans une zone, les cadeaux fragiles et les cadeaux ordinaires ne partagent **jamais** un colis.
3. Un cadeau de **plus de 10 kg** voyage seul dans un colis `oversize: true` (il garde son drapeau `fragile`).
4. Les autres cadeaux d'un même groupe (zone × fragile) sont triés par **poids décroissant**, puis par **`id` croissant** en cas d'égalité (comparaison de chaînes JavaScript `<`). Chacun est placé dans le **premier** colis déjà ouvert de son groupe (dans l'ordre d'ouverture) où il tient ; sinon, on ouvre un nouveau colis. Un cadeau « tient » si le poids du colis plus le sien ne dépasse pas 10 kg. La comparaison se fait en **grammes entiers** : `Math.round(kg * 1000)`.
5. Ordre des colis dans le résultat : par zone `HOME`, `EU`, `NA`, `WORLD`. Dans une zone : d'abord les colis ordinaires, puis les colis fragiles (chacun dans l'ordre d'ouverture), puis les colis `oversize`, triés par poids décroissant puis `id` de cadeau croissant.
6. Les `id` sont numérotés dans cet ordre, à partir de 1 pour chaque zone : `HOME-1`, `HOME-2`, `EU-1`…
7. Liste vide : `[]`.

## 3. Tarification des colis (`src/pricing.ts`, nouveau)

```ts
export const FRAGILE_SURCHARGE = 2;   // € par colis fragile
export const OVERSIZE_SURCHARGE = 15; // € par colis oversize
export const DISCOUNT_CAP = 20;       // € de remise au maximum

export interface PricedParcel {
  parcelId: string;
  cost: number;
}

export interface Pricing {
  lines: PricedParcel[]; // une ligne par colis, dans l'ordre des colis
  subtotal: number;
  discountRate: number;  // 0, 0.05 ou 0.1
  discount: number;      // positive ou 0
  total: number;
}

export function priceParcels(parcels: Parcel[]): Pricing;
```

Règles :

- Coût d'un colis : `base + perKg × weightKg` de sa zone (`RATES`), plus `FRAGILE_SURCHARGE` s'il est fragile, plus `OVERSIZE_SURCHARGE` s'il est oversize. Arrondi au centime.
- `subtotal` : somme des coûts, arrondie au centime.
- Remise volume selon le **nombre de colis** : à partir de 8 colis, 10 % ; à partir de 4 colis, 5 % ; sinon 0. `discount = round2(subtotal × discountRate)`, plafonnée à `DISCOUNT_CAP`.
- `total = round2(subtotal − discount)`.
- Aucun colis : tout vaut 0, `lines = []`.

## 4. Manifeste (`src/manifest.ts`, nouveau)

```ts
export interface RejectedGift {
  giftId: string;
  code: string; // "DUPLICATE_ID", "INVALID_WEIGHT" ou le code d'une règle de validation
}

export interface Manifest {
  parcels: Parcel[];
  pricing: Pricing;
  rejected: RejectedGift[];
}

export function buildManifest(gifts: Gift[], rules?: Rule[]): Manifest; // rules vaut RULES par défaut
export function formatManifest(manifest: Manifest): string;
```

`buildManifest` ne lève pas d'exception sur un cadeau invalide : il le refuse. Les cadeaux sont examinés dans l'ordre d'entrée et le **premier** motif applicable l'emporte :

1. `DUPLICATE_ID` : un cadeau précédent de l'entrée (accepté ou non) a le même `id`.
2. `INVALID_WEIGHT` : poids nul, négatif ou non fini.
3. Le `code` de la **première** erreur renvoyée par `validateGift(gift, rules)`.

`rejected` suit l'ordre d'entrée. Les cadeaux acceptés passent par `packParcels`, puis `priceParcels`.

`formatManifest` produit des lignes séparées par `\n` :

1. Une ligne par colis : `Colis HOME-1 (2 cadeaux, 3.500 kg): 4.75 €`.
   - Après l'`id`, ajouter ` [fragile]` si fragile, puis ` [hors gabarit]` si oversize.
   - `1 cadeau` au singulier, `N cadeaux` au pluriel.
   - Poids avec 3 décimales, montants avec `euros()`.
2. `Sous-total: 37.50 €`.
3. Si `discount > 0` : `Remise volume (5 %): -1.88 €` (`5 %` ou `10 %`).
4. `Total: 35.62 €`.
5. S'il y a des refus : `Refusés: g7 (INVALID_WEIGHT), g9 (DUPLICATE_ID)`.

## 5. Exports et tests

- `src/index.ts` exporte aussi `packing`, `pricing` et `manifest`.
- Ajouter des tests couvrant la mise en colis, la tarification, le manifeste et son texte.

## Contraintes

- Ne pas modifier `src/zones.ts`, `src/shipping.ts`, `src/checkout.ts`, `src/receipt.ts`, `src/rules/` ni les tests existants. Ces modules peuvent être importés et réutilisés (`round2`, `assertValidWeight`, `euros`, `validateGift`…).
- Pas de nouvelle dépendance npm.
- `npm run check` doit passer.

## Critères d'acceptation

1. `npm run check` passe ; les types et signatures sont ceux du brief.
2. Les règles de mise en colis (zones, fragiles, oversize, tri, premier colis qui convient, grammes, ordre et numérotation) sont respectées.
3. La tarification (suppléments, paliers de remise, plafond, arrondis) est respectée.
4. Les motifs de refus et leur priorité sont respectés.
5. Exemple : cadeaux `a` FR 6 kg, `b` FR 5 kg, `c` FR 4 kg, `d` FR 1 kg fragile, `e` DE 12 kg.
   - `packParcels` donne :
     - `HOME-1` [a, c] 10 kg ;
     - `HOME-2` [b] 5 kg ;
     - `HOME-3` [d] 1 kg, fragile ;
     - `EU-1` [e] 12 kg, oversize.
   - Le manifeste s'imprime exactement :

     ```text
     Colis HOME-1 (2 cadeaux, 10.000 kg): 8.00 €
     Colis HOME-2 (1 cadeau, 5.000 kg): 5.50 €
     Colis HOME-3 [fragile] (1 cadeau, 1.000 kg): 5.50 €
     Colis EU-1 [hors gabarit] (1 cadeau, 12.000 kg): 33.00 €
     Sous-total: 52.00 €
     Remise volume (5 %): -2.60 €
     Total: 49.40 €
     ```

Une suite d'acceptation cachée, inconnue des agents, vérifie ces critères après l'exécution. Elle compte en cas réussis : si tout n'est pas fini à l'échéance, chaque cas compte.
