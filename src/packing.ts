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
  if (a.weightKg !== b.weightKg) return b.weightKg - a.weightKg;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

export function packParcels(gifts: Gift[]): Parcel[] {
  const grouped = new Map<Zone, Gift[]>();
  for (const gift of gifts) {
    assertValidWeight(gift);
    const zone = zoneOf(gift.destination);
    const group = grouped.get(zone) ?? [];
    group.push(gift);
    grouped.set(zone, group);
  }

  const result: Parcel[] = [];
  for (const zone of ZONES) {
    const giftsInZone = grouped.get(zone) ?? [];
    const zoneParcels: Parcel[] = [];
    for (const fragile of [false, true]) {
      const bins: { parcel: Parcel; grams: number }[] = [];
      const regular = giftsInZone
        .filter((gift) => gift.weightKg <= PARCEL_MAX_KG && Boolean(gift.fragile) === fragile)
        .sort(compareGifts);
      for (const gift of regular) {
        const grams = Math.round(gift.weightKg * 1000);
        let bin = bins.find((candidate) => candidate.grams + grams <= PARCEL_MAX_KG * 1000);
        if (!bin) {
          bin = {
            parcel: { id: "", zone, giftIds: [], weightKg: 0, fragile, oversize: false },
            grams: 0,
          };
          bins.push(bin);
        }
        bin.parcel.giftIds.push(gift.id);
        bin.grams += grams;
        bin.parcel.weightKg = bin.grams / 1000;
      }
      zoneParcels.push(...bins.map((bin) => bin.parcel));
    }

    const oversized = giftsInZone.filter((gift) => gift.weightKg > PARCEL_MAX_KG).sort(compareGifts);
    for (const gift of oversized) {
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
    result.push(...zoneParcels);
  }
  return result;
}
