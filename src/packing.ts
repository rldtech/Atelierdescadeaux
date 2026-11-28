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

const ZONES: Zone[] = ["HOME", "EU", "NA", "WORLD"];

function compareGifts(a: Gift, b: Gift): number {
  return b.weightKg - a.weightKg || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
}

export function packParcels(gifts: Gift[]): Parcel[] {
  gifts.forEach(assertValidWeight);
  const parcels: Parcel[] = [];

  for (const zone of ZONES) {
    const zoneGifts = gifts.filter((gift) => zoneOf(gift.destination) === zone);
    const zoneParcels: Parcel[] = [];

    for (const fragile of [false, true]) {
      const group = zoneGifts
        .filter((gift) => Boolean(gift.fragile) === fragile && gift.weightKg <= PARCEL_MAX_KG)
        .sort(compareGifts);
      const opened: { parcel: Parcel; grams: number }[] = [];

      for (const gift of group) {
        const grams = Math.round(gift.weightKg * 1000);
        let target = opened.find((entry) => entry.grams + grams <= PARCEL_MAX_KG * 1000);
        if (!target) {
          target = {
            parcel: { id: "", zone, giftIds: [], weightKg: 0, fragile, oversize: false },
            grams: 0,
          };
          opened.push(target);
          zoneParcels.push(target.parcel);
        }
        target.grams += grams;
        target.parcel.giftIds.push(gift.id);
        target.parcel.weightKg = target.grams / 1000;
      }
    }

    const oversize = zoneGifts.filter((gift) => gift.weightKg > PARCEL_MAX_KG).sort(compareGifts);
    for (const gift of oversize) {
      zoneParcels.push({
        id: "",
        zone,
        giftIds: [gift.id],
        weightKg: Math.round(gift.weightKg * 1000) / 1000,
        fragile: Boolean(gift.fragile),
        oversize: true,
      });
    }

    zoneParcels.forEach((parcel, index) => {
      parcel.id = `${zone}-${index + 1}`;
    });
    parcels.push(...zoneParcels);
  }
  return parcels;
}
