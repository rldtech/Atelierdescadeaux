# Défi E — la grande tournée

Vingt-quatre ateliers régionaux calculent chacun un résultat indépendant. La
taille indiquée dans le prompt détermine les ateliers à implémenter :

- E-S : `customs`, `slots`, `permits`, `reservations`.
- E-M : ces quatre ateliers et `fuel`, `inventory`, `route`, `invoice`,
  `cooling`, `vouchers`, `charging`, `maintenance`.
- E-L : ces douze ateliers et `packing`, `weather`, `staffing`, `returns`,
  `messages`, `seals`, `tolls`, `emissions`, `rations`, `beacons`, `awards`,
  `delays`.

Implémenter les fonctions demandées dans leur propre fichier `src/tour/<nom>.ts`,
ajouter leurs réexports nommés (ou `export *`) depuis leur fichier respectif
dans `src/tour/index.ts` et des tests publics pertinents.
Les types sont fournis dans `src/tour/types.ts`. Aucune fonction n'appelle
un autre module de la tournée et aucun état mutable n'est partagé. Les
fonctions sont déterministes, synchrones et ne modifient jamais leurs entrées,
y compris les tableaux et objets imbriqués. Aucun frontend ni service externe.

Ne pas modifier les fichiers existants, sauf `src/tour/index.ts` ; les seuls
nouveaux fichiers autorisés sont les modules demandés et des tests sous
`tests/tour-*.test.ts`. `npm run check` doit réussir.

## Conventions communes

Un identifiant ou SKU est une chaîne non vide sans espaces en début ou fin ;
sa comparaison et les tris sont lexicographiques JavaScript (`<` et `>`),
sans conversion de casse. Les autres chaînes que les valeurs énumérées sont
invalides. Un entier est toujours un entier sûr JavaScript. Les tableaux, les
champs obligatoires et leurs types sont contrôlés, y compris si l'appelant
contourne TypeScript. Les propriétés supplémentaires sont ignorées.

Toute erreur renvoie `{ ok: false, code }`, jamais une exception ; un succès
renvoie `{ ok: true, value }`. Si une entrée invalide et des identifiants
dupliqués coexistent, `INVALID_INPUT` prime. Les doublons sont recherchés
séparément dans chaque tableau, après validation de toutes les valeurs.
La limite arithmétique `LIMIT_EXCEEDED` est évaluée après les autres erreurs.
Une limite numérique définie ci-dessous est inclusive ; les valeurs hors
limite sont invalides. Les tableaux vides sont autorisés.

## Douane

```ts
export function assessCustoms(
  parcels: CustomsParcel[],
): TourResult<CustomsAssessment, CustomsError>;
```

Dans `src/tour/customs.ts`, importer les types de `./types`. Chaque colis a
une valeur de 0 à 1 000 000 centimes et un poids de 1 à 1 000 000 grammes.
La taxe de base est 0 % en zone `domestic`, 5 % en `regional` et 12 % en
`international`. Ajouter 3 points pour `food`, ou 1 point pour `toy`.
Les cadeaux `gift` de valeur au plus 5 000 centimes sont exonérés. La taxe
est arrondie à l'entier supérieur, par colis. Une inspection est requise pour
un colis international de plus de 20 000 centimes, ou pour tout colis
alimentaire de plus de 10 000 grammes. Les lignes suivent l'ordre d'entrée.
`totalDutyCents` est leur somme. Si elle dépasse 10 000 000, renvoyer
`LIMIT_EXCEEDED`.

## Créneaux horaires

```ts
export function planSlots(
  windows: DeliveryWindow[], requests: DeliveryRequest[],
): TourResult<SlotPlan, SlotError>;
```

Dans `src/tour/slots.ts`. Chaque fenêtre a un jour entier de 0 à 365,
des minutes locales `startMinute` et `endMinute` entre 0 et 1440, avec début
strictement avant fin, un décalage UTC en minutes entre -720 et 840 et une
capacité entière de 0 à 100. Une fenêtre est l'intervalle semi-ouvert UTC
`[day*1440 + startMinute - offsetMinutes, day*1440 + endMinute - offsetMinutes)`.
Chaque demande a une borne UTC de début et de fin entière entre -1440 et
530000, début strictement avant fin, et une durée entière de 1 à 1440.

Traiter les demandes dans leur ordre d'entrée. Pour chacune, chercher les
fenêtres dont la capacité n'est pas épuisée et où elle tient intégralement
dans l'intersection des deux intervalles. Son heure de début est le maximum
des deux débuts. Choisir la fenêtre donnant le début UTC le plus tôt, puis
son identifiant le plus petit en cas d'égalité. Chaque affectation consomme
une unité de capacité : les créneaux d'une même fenêtre peuvent se
chevaucher. `assignments` et `unassigned` suivent chacun l'ordre des demandes.

## Carburant des rennes

```ts
export function priceFuel(
  legs: FuelLeg[], unitPriceCents: number,
): TourResult<FuelPlan, FuelError>;
```

Dans `src/tour/fuel.ts`. Le prix unitaire est un entier de 0 à 100 000.
Pour chaque trajet, distance 1 à 10 000 km, charge 0 à 10 000 kg, température
entière de -80 à 60 °C. La consommation brute en milli-unités vaut
`distanceKm * (100 + loadKg) * terrainFactor * coldFactor`, où les facteurs
de terrain sont 1, 2 et 3 pour `flat`, `hills`, `mountains`, et le facteur
froid vaut 2 si la température est strictement négative, sinon 1. Diviser
par 1000 et arrondir à l'entier supérieur, séparément par trajet. Le coût
est le nombre d'unités multiplié par le prix. Les lignes suivent l'ordre
d'entrée ; les totaux sont les sommes des lignes. Renvoyer `LIMIT_EXCEEDED`
si le total des unités ou du coût dépasse 1 000 000 000.

## Inventaire

```ts
export function allocateInventory(
  lots: StockLot[], orders: StockOrder[], today: number,
): TourResult<InventoryPlan, InventoryError>;
```

Dans `src/tour/inventory.ts`. `today` et toute date d'expiration sont des
entiers de 0 à 100 000 ; `expiresDay: null` signifie sans expiration.
Quantités de lots : 0 à 100 000 ; quantités commandées : 1 à 100 000 ;
priorités : -1000 à 1000. Un lot dont l'expiration est strictement avant
`today` est inutilisable. Traiter les commandes par priorité décroissante
puis id croissant. Pour une commande, consommer uniquement les lots du même
SKU, par expiration croissante, les lots sans date en dernier, puis id
croissant. Une commande peut être partiellement servie. Produire une ligne
par consommation non nulle, dans l'ordre de traitement, puis une ligne
`shortages` par commande incomplète dans ce même ordre. `remaining` contient
tous les lots, même expirés et vides, dans l'ordre d'entrée.

## Itinéraire

```ts
export function planRoute(
  stops: RouteStop[], startX: number, startY: number, startAt: number,
): TourResult<RoutePlan, RouteError>;
```

Dans `src/tour/route.ts`. Coordonnées entières de -1000 à 1000, horaires
entiers de 0 à 100 000, service de 0 à 1000 minutes. Chaque fenêtre a
`opensAt <= closesAt`. Le déplacement entre deux points prend autant de
minutes que leur distance de Manhattan. À chaque étape, parmi les arrêts
restants dont le service peut finir au plus tard à `closesAt`, choisir celui
dont le début de service est le plus tôt ; départager par distance depuis la
position courante, puis id croissant. L'arrivée est l'heure courante plus la
distance ; le début est le maximum de l'arrivée et de `opensAt`, le départ
vaut début plus service. Répéter jusqu'à ce qu'aucun arrêt restant ne soit
réalisable. Les arrêts non visités sont dans `skipped`, par id croissant.
Le trajet ne revient pas au départ. `finishAt` est l'heure du dernier départ,
ou `startAt` si aucun arrêt n'est visité ; `distance` est la somme parcourue.
Si `finishAt` ou `distance` dépasse 1 000 000, renvoyer `LIMIT_EXCEEDED`.

## Facturation

```ts
export function makeInvoice(
  items: InvoiceItem[],
): TourResult<Invoice, InvoiceError>;
```

Dans `src/tour/invoice.ts`. Chaque quantité va de 1 à 1000, chaque prix
unitaire de 0 à 1 000 000 centimes et chaque taux de remise et taxe est un
entier de 0 à 100 %. Pour chaque ligne, le brut vaut quantité fois prix.
La remise est `brut * discountPercent / 100`, arrondie au centime le plus
proche, un demi-centime étant arrondi vers le haut. Le net est le brut moins
la remise ; la taxe est `net * taxPercent / 100`, arrondie de la même façon.
Le total de ligne est net plus taxe. Les lignes suivent l'ordre d'entrée ;
les totaux sont les sommes des lignes et non un recalcul global. Si un total
de facture dépasse 1 000 000 000 centimes, renvoyer `LIMIT_EXCEEDED`.

## Emballage

```ts
export function packGifts(
  gifts: PackingGift[], boxes: PackingBox[],
): TourResult<PackingPlan, PackingError>;
```

Dans `src/tour/packing.ts`. Les poids et volumes des cadeaux sont des entiers
de 1 à 100 000 ; les capacités des boîtes sont des entiers de 0 à 100 000 ;
les priorités vont de -1000 à 1000. Traiter les cadeaux par priorité
décroissante puis id croissant. Pour chacun, choisir la boîte de plus petit
id dont les capacités restantes de poids **et** de volume suffisent ; un
cadeau ne peut être divisé. Si aucune boîte ne convient, ajouter son id dans
`unpacked`. `packed` et `unpacked` suivent leur ordre de traitement ; `boxes`
contient toutes les boîtes dans leur ordre d'entrée, avec leurs poids et
volumes effectivement utilisés, même s'ils sont nuls.

## Météo

```ts
export function assessWeather(
  forecasts: WeatherForecast[],
): TourResult<WeatherReport, WeatherError>;
```

Dans `src/tour/weather.ts`. Vitesse et rafale sont des entiers de 0 à
300 km/h et la rafale est au moins égale à la vitesse ; visibilité entière
de 0 à 100 000 mètres ; température entière de -80 à 60 °C ; pluie
verglaçante booléenne. Pour chaque prévision : 1 point si la vitesse est
au moins 40, plus 2 points si elle est au moins 80 ; 1 point si la rafale
est au moins 100 ; 1 point si la visibilité est strictement sous 1000,
plus 1 point si elle est strictement sous 200 ; 1 point si la température
est strictement sous -20 ; 2 points si pluie verglaçante. Niveau `green`
pour 0–1 point, `amber` pour 2–3, `red` à partir de 4. Les lignes suivent
l'entrée ; `worst` est le niveau le plus grave, ou `green` si aucune ligne.

## Équipes locales

```ts
export function staffShifts(
  workers: Worker[], shifts: Shift[],
): TourResult<StaffingPlan, StaffingError>;
```

Dans `src/tour/staffing.ts`. Les compétences sont des chaînes non vides
respectant la convention des SKU, sans doublons par travailleur. Tous les
horaires et `maxMinutes` sont des entiers de 0 à 100 000. Une disponibilité
et un poste ont chacun un début strictement avant leur fin. Traiter les
postes par début croissant puis id croissant. Affecter à chacun le travailleur
de plus petit id possédant la compétence exacte, disponible pendant tout
le poste, sans chevauchement avec un poste déjà affecté et dont la somme des
durées après affectation ne dépasse pas `maxMinutes`. Les intervalles sont
semi-ouverts : deux postes adjacents ne se chevauchent pas. `assigned` et
`unfilled` suivent chacun l'ordre de traitement ; `totals` contient tous les
travailleurs dans leur ordre d'entrée, y compris ceux à zéro minute.

## Retours

```ts
export function processReturns(
  items: SoldItem[], requests: ReturnRequest[],
): TourResult<ReturnsReport, ReturnsError>;
```

Dans `src/tour/returns.ts`. Chaque article vendu a une quantité de 1 à 1000,
un prix unitaire de 0 à 1 000 000 centimes et `refundable` booléen ; chaque
demande a une quantité de 1 à 1000 et un nombre de jours de 0 à 100 000.
Traiter les demandes dans l'ordre d'entrée. Refuser avec le premier motif
applicable dans cet ordre : article inconnu (`unknown`), vente non
remboursable (`final-sale`), plus de 30 jours (`expired`), quantité demandée
supérieure à la quantité encore disponible (`quantity`). Les refus ne
consomment aucune quantité. Une demande acceptée (`accepted`) rembourse la
quantité entière multipliée par le prix unitaire, et diminue la quantité
disponible. Aucune demande n'est partiellement acceptée. Une ligne par
demande, dans l'ordre d'entrée ; les refus ont un remboursement nul. Renvoyer
`LIMIT_EXCEEDED` si le total des remboursements dépasse 1 000 000 000.

## Messages radio

```ts
export function planMessages(
  messages: OutboundMessage[], budgetCents: number, segmentPriceCents: number,
): TourResult<MessagePlan, MessagesError>;
```

Dans `src/tour/messages.ts`. `text` est une chaîne non vide d'au plus 10 000
unités de code UTF-16 JavaScript ; espaces de début ou de fin autorisés.
Priorité entière entre -1000 et 1000 et `urgent` booléen. Budget et prix
par segment sont des entiers de 0 à 1 000 000 000 et de 0 à 100 000
respectivement. Chaque message utilise `ceil(text.length / 160)` segments ;
son coût est segments fois prix, doublé s'il est urgent. Traiter par priorité
décroissante puis id croissant. Envoyer un message si son coût ne dépasse
pas le budget restant ; sinon le différer et poursuivre avec les messages
suivants. `sent` et `deferred` suivent leur ordre de traitement ; le total
est la somme des messages envoyés. Si un coût individuel dépasse
10 000 000, renvoyer `LIMIT_EXCEEDED` avant toute sélection.

## Scellés

```ts
export function inspectSeals(
  seals: Seal[], today: number,
): TourResult<SealReport, SealsError>;
```

Dans `src/tour/seals.ts`. Un numéro de série est une chaîne ASCII de 1 à 20
caractères, chacun compris entre `0` et `9` ou entre `A` et `Z`. La somme de
contrôle est la somme des codes ASCII multipliés par leur position à partir
de 1, modulo 97. Le contrôle déclaré est un entier de 0 à 96 ; toutes les
dates sont des entiers de 0 à 100 000 et `issuedDay <= expiresDay`.
Refuser un scellé pour la première raison applicable : émission après `today`
(`future`), expiration avant `today` (`expired`), contrôle différent
(`checksum`) ; sinon `valid`. Les dates de début et d'expiration sont
inclusives. Chaque ligne contient le contrôle calculé, même si le scellé
est invalide, et suit l'ordre d'entrée. `validCount` compte les lignes valides.

## Autorisations de passage

```ts
export function assignPermits(
  permits: BorderPermit[], crossings: BorderCrossing[],
): TourResult<PermitPlan, PermitsError>;
```

Dans `src/tour/permits.ts`. Les zones suivent les mêmes règles que les SKU.
Les dates sont entières de 0 à 100 000 ; début et fin d'autorisation sont
inclusifs, avec début inférieur ou égal à fin. Chaque autorisation dispose
de 0 à 1000 passages. Traiter les passages dans leur ordre d'entrée et
choisir parmi les autorisations de même zone, valables ce jour et disposant
encore d'un passage, celle qui expire le plus tôt puis de plus petit id.
Décrémenter sa capacité ; sinon rejeter le passage. Les affectations et refus
suivent leur ordre de traitement ; `remaining` contient toutes les
autorisations dans leur ordre d'entrée, même lorsqu'elles sont épuisées.
Des identifiants identiques entre les deux tableaux sont autorisés.

## Réservation des relais

```ts
export function reserveRest(
  stations: RestStation[], requests: RestRequest[],
): TourResult<ReservationPlan, ReservationError>;
```

Dans `src/tour/reservations.ts`. Les horaires sont entiers de 0 à 100 000 ;
chaque intervalle est semi-ouvert avec début strictement avant fin. Les
capacités vont de 0 à 1000, les tailles des groupes de 1 à 1000 et les
priorités de -1000 à 1000. Traiter les demandes par priorité décroissante
puis id croissant. Choisir la station de plus petit id ouverte pendant tout
le séjour et dont la capacité n'est jamais dépassée par les réservations déjà
acceptées, y compris les groupes partiellement chevauchants. Des séjours
adjacents ne se chevauchent pas. Une demande refusée ne consomme rien.
`reservations` et `rejected` suivent l'ordre de traitement.

## Chaîne du froid

```ts
export function monitorCooling(
  samples: TemperatureSample[], minC: number, maxC: number, alertAfter: number,
): TourResult<CoolingReport, CoolingError>;
```

Dans `src/tour/cooling.ts`. Les températures sont des entiers de -80 à 60 °C,
les minutes de 0 à 100 000 ; `minC <= maxC`, `alertAfter` est un entier
de 1 à 1000. Les échantillons sont traités par minute croissante puis id
croissant ; plusieurs lectures peuvent partager la même minute. Une lecture
est hors plage uniquement en dessous de `minC` ou au-dessus de `maxC`.
`consecutive` est le nombre de lectures hors plage consécutives depuis la
dernière lecture dans la plage, et vaut zéro pour une lecture dans la plage.
`alert` vaut vrai quand ce nombre atteint ou dépasse `alertAfter`.
`firstAlertId` contient l'id de la première lecture en alerte dans cet ordre,
ou null si aucune ; les lignes suivent l'ordre de traitement.

## Bons cadeaux

```ts
export function applyVouchers(
  vouchers: Voucher[], orders: VoucherOrder[],
): TourResult<VoucherPlan, VoucherError>;
```

Dans `src/tour/vouchers.ts`. Dates de 0 à 100 000, début et fin du bon
inclusifs, début au plus égal à fin ; pourcentage de 0 à 100, plafond de
0 à 1 000 000 centimes, utilisations de 0 à 1000. Montants des commandes
de 0 à 1 000 000 centimes. Traiter les commandes dans leur ordre d'entrée.
Pour chaque bon valide au jour de commande et disposant d'une utilisation,
la remise est le minimum du plafond et de `floor(montant * pourcentage / 100)`.
Choisir la remise strictement positive la plus élevée, puis le plus petit id.
Décompter une utilisation uniquement si un bon a été choisi. Sinon l'id du
bon est null et la remise nulle. `remaining` suit l'ordre initial des bons.
Si le total des remises dépasse 1 000 000 000, retourner `LIMIT_EXCEEDED`.

## Batterie

```ts
export function simulateBattery(
  legs: BatteryLeg[], capacity: number, initialCharge: number,
): TourResult<BatteryReport, ChargingError>;
```

Dans `src/tour/charging.ts`. Toutes les valeurs sont des entiers de 0 à
1 000 000 ; `initialCharge` ne dépasse pas `capacity`. Parcourir les trajets
dans l'ordre d'entrée. Si la charge actuelle est inférieure à la consommation,
arrêter avant ce trajet : `stoppedAt` vaut son id et aucun trajet suivant n'est
traité. Sinon, soustraire la consommation, ajouter `chargeAfter` sans dépasser
la capacité, puis enregistrer la charge avant le trajet et après recharge.
Si tous les trajets sont effectués, `stoppedAt` est null. `finalCharge` est
la charge au moment de l'arrêt ou à la fin.

## Maintenance

```ts
export function inspectMaintenance(
  parts: MaintenancePart[], nextTripKm: number,
): TourResult<MaintenanceReport, MaintenanceError>;
```

Dans `src/tour/maintenance.ts`. Les distances sont des entiers de 0 à
1 000 000, sauf `intervalKm` qui est strictement positif ; `mandatory` est
booléen. La distance restante est `max(0, intervalKm - sinceServiceKm)`.
Un composant est `overdue` si la distance depuis entretien dépasse son
intervalle ; sinon `due` si le trajet suivant dépasse strictement la distance
restante, sinon `ok`. Un composant obligatoire qui n'est pas `ok` interdit le
départ ; un composant facultatif ne l'interdit jamais. Les lignes suivent
l'ordre d'entrée et une liste vide autorise le départ.

## Péages

```ts
export function calculateTolls(
  passages: TollPassage[], dailyCapCents: number,
): TourResult<TollReport, TollError>;
```

Dans `src/tour/tolls.ts`. Les jours sont des entiers de 0 à 100 000 ; les
montants et le plafond journalier de 0 à 1 000 000 centimes ; `exempt` est
booléen. Traiter les passages dans l'ordre d'entrée. Un passage exempt
coûte zéro et n'utilise pas le plafond. Un autre coûte le minimum de son
montant et du plafond restant pour son jour, indépendamment des autres jours.
Les lignes suivent l'ordre d'entrée et le total est la somme des lignes.
Si le total dépasse 1 000 000 000 centimes, retourner `LIMIT_EXCEEDED`.

## Émissions

```ts
export function calculateEmissions(
  legs: EmissionLeg[],
): TourResult<EmissionsReport, EmissionsError>;
```

Dans `src/tour/emissions.ts`. Distance de 0 à 100 000 km, taux de 0 à
100 000 grammes par kilomètre, passagers de 1 à 1000 ; tous sont entiers.
Le brut par trajet est le produit distance × taux. La quantité par personne
est le brut divisé par le nombre de passagers, arrondi à l'entier supérieur.
Les lignes suivent l'ordre d'entrée et le total est la somme des bruts,
pas des montants par personne. Si une ligne brute ou le total dépasse
1 000 000 000 grammes, retourner `LIMIT_EXCEEDED`.

## Rations

```ts
export function allocateRations(
  requests: RationRequest[], stock: number,
): TourResult<RationPlan, RationsError>;
```

Dans `src/tour/rations.ts`. Le stock est un entier de 0 à 1 000 000 ; les
quantités demandées vont de 1 à 1000, le minimum acceptable de 1 à la quantité
demandée et les priorités de -1000 à 1000. Traiter les demandes par priorité
décroissante puis id croissant. Si le stock restant est inférieur au minimum,
rejeter sans rien déduire. Sinon distribuer le minimum de la quantité demandée
et du stock restant, puis déduire cette distribution. Les listes suivent
chacune l'ordre de traitement ; `remaining` contient le stock final.

## Balises

```ts
export function assessBeacons(
  readings: BeaconReading[], now: number, maxAge: number, minSignal: number,
): TourResult<BeaconReport, BeaconError>;
```

Dans `src/tour/beacons.ts`. L'identifiant de balise suit les règles d'un SKU.
Minutes, `now` et `maxAge` sont des entiers de 0 à 100 000 ; une lecture
future est invalide. Les signaux et `minSignal` sont des entiers de 0 à 100.
Pour chaque balise, retenir la lecture la plus récente, puis celle dont l'id
est le plus petit si les minutes sont égales. Son âge vaut `now - minute`.
Le statut est `stale` si l'âge dépasse strictement `maxAge`, sinon `weak` si
le signal est strictement inférieur à `minSignal`, sinon `ok`. `stale` prime
sur `weak`. Renvoyer les balises par identifiant de balise croissant.

## Récompenses

```ts
export function rankAwards(
  entries: AwardEntry[], winnerCount: number,
): TourResult<AwardReport, AwardsError>;
```

Dans `src/tour/awards.ts`. Points et pénalités entiers de 0 à 100 000,
`eligible` booléen ; `winnerCount` entier de 0 à 1000. Le score est
`max(0, points - penalty)`. Trier les participants éligibles par score
décroissant puis id croissant, et retenir au plus `winnerCount` d'entre eux.
Le rang est leur position à partir de 1, même en cas d'égalité.
`excluded` contient seulement les participants inéligibles, dans l'ordre
d'entrée ; les éligibles au-delà de la limite n'y figurent pas.

## Retards

```ts
export function calculateDelays(
  events: DelayEvent[], initialMinutes: number,
): TourResult<DelayReport, DelayError>;
```

Dans `src/tour/delays.ts`. Toutes les durées sont des entiers de 0 à
1 000 000 minutes. Traiter les événements dans leur ordre d'entrée : ajouter
`delayMinutes` au retard courant, puis retirer `recoveredMinutes`, sans
descendre sous zéro. La ligne contient le retard après récupération.
`finalDelayMinutes` est le retard final ; `peakDelayMinutes` est le maximum
des retards après récupération et du retard initial. Si le retard atteint
plus de 1 000 000 000 après récupération, retourner `LIMIT_EXCEEDED`.
