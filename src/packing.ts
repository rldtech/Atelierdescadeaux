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

interface OpenParcel {
  giftIds: string[];
  weightGrams: number;
}

const ZONES: Zone[] = ["HOME", "EU", "NA", "WORLD"];

function compareGifts(a: Gift, b: Gift): number {
  return b.weightKg - a.weightKg || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
}

export function packParcels(gifts: Gift[]): Parcel[] {
  gifts.forEach(assertValidWeight);

  const parcels: Parcel[] = [];
  for (const zone of ZONES) {
    const zoneGifts = gifts.filter((gift) => zoneOf(gift.destination) === zone);
    let number = 0;
    const append = (parcel: OpenParcel, fragile: boolean, oversize: boolean) => {
      parcels.push({
        id: `${zone}-${++number}`,
        zone,
        giftIds: parcel.giftIds,
        weightKg: parcel.weightGrams / 1000,
        fragile,
        oversize,
      });
    };

    for (const fragile of [false, true]) {
      const group = zoneGifts
        .filter((gift) => gift.weightKg <= PARCEL_MAX_KG && Boolean(gift.fragile) === fragile)
        .sort(compareGifts);
      const open: OpenParcel[] = [];
      for (const gift of group) {
        const weightGrams = Math.round(gift.weightKg * 1000);
        let parcel = open.find((candidate) => candidate.weightGrams + weightGrams <= PARCEL_MAX_KG * 1000);
        if (!parcel) {
          parcel = { giftIds: [], weightGrams: 0 };
          open.push(parcel);
        }
        parcel.giftIds.push(gift.id);
        parcel.weightGrams += weightGrams;
      }
      for (const parcel of open) append(parcel, fragile, false);
    }

    const oversize = zoneGifts.filter((gift) => gift.weightKg > PARCEL_MAX_KG).sort(compareGifts);
    for (const gift of oversize) {
      append({ giftIds: [gift.id], weightGrams: Math.round(gift.weightKg * 1000) }, Boolean(gift.fragile), true);
    }
  }
  return parcels;
}
