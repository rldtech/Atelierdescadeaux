import type { Gift } from "./gift.js";
import { assertValidWeight } from "./shipping.js";
import { zoneOf, type Zone } from "./zones.js";

export const PARCEL_MAX_KG = 10;

export interface Parcel {
  id: string;
  zone: Zone;
  giftIds: string[];
  weightKg: number;
  fragile: boolean;
  oversize: boolean;
}

interface WeightedGift {
  gift: Gift;
  grams: number;
}

interface OpenParcel {
  giftIds: string[];
  grams: number;
  fragile: boolean;
  oversize: boolean;
}

const ZONES: Zone[] = ["HOME", "EU", "NA", "WORLD"];
const MAX_GRAMS = PARCEL_MAX_KG * 1000;

function compareGifts(a: WeightedGift, b: WeightedGift): number {
  if (a.gift.weightKg !== b.gift.weightKg) {
    return a.gift.weightKg > b.gift.weightKg ? -1 : 1;
  }
  return a.gift.id < b.gift.id ? -1 : a.gift.id > b.gift.id ? 1 : 0;
}

export function packParcels(gifts: Gift[]): Parcel[] {
  const grouped = new Map<Zone, WeightedGift[]>(
    ZONES.map((zone) => [zone, []]),
  );
  for (const gift of gifts) {
    assertValidWeight(gift);
    grouped.get(zoneOf(gift.destination))!.push({
      gift,
      grams: Math.round(gift.weightKg * 1000),
    });
  }

  const result: Parcel[] = [];
  for (const zone of ZONES) {
    const zoneGifts = grouped.get(zone)!;
    const opened: OpenParcel[] = [];
    for (const fragile of [false, true]) {
      const group = zoneGifts
        .filter(({ gift }) => gift.weightKg <= PARCEL_MAX_KG && !!gift.fragile === fragile)
        .sort(compareGifts);
      const parcels: OpenParcel[] = [];
      for (const { gift, grams } of group) {
        let parcel = parcels.find((candidate) => candidate.grams + grams <= MAX_GRAMS);
        if (!parcel) {
          parcel = { giftIds: [], grams: 0, fragile, oversize: false };
          parcels.push(parcel);
        }
        parcel.giftIds.push(gift.id);
        parcel.grams += grams;
      }
      opened.push(...parcels);
    }

    for (const { gift, grams } of zoneGifts
      .filter(({ gift }) => gift.weightKg > PARCEL_MAX_KG)
      .sort(compareGifts)) {
      opened.push({
        giftIds: [gift.id],
        grams,
        fragile: !!gift.fragile,
        oversize: true,
      });
    }

    opened.forEach((parcel, index) => {
      result.push({
        id: `${zone}-${index + 1}`,
        zone,
        giftIds: parcel.giftIds,
        weightKg: parcel.grams / 1000,
        fragile: parcel.fragile,
        oversize: parcel.oversize,
      });
    });
  }
  return result;
}
