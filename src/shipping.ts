import type { Gift } from "./gift.js";
import { RATES, zoneOf, type Zone } from "./zones.js";

export interface BasketCost {
  byZone: Partial<Record<Zone, number>>;
  subtotal: number;
  discount: number;
  total: number;
}

export function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

export function assertValidWeight(gift: Gift): void {
  if (!Number.isFinite(gift.weightKg) || gift.weightKg <= 0) {
    throw new RangeError(`Gift ${gift.id}: weight must be a positive number`);
  }
}

/** Shipping cost of a single gift, in euros, rounded to the cent. */
export function shippingCost(gift: Gift): number {
  assertValidWeight(gift);
  const rate = RATES[zoneOf(gift.destination)];
  return round2(rate.base + rate.perKg * gift.weightKg);
}

export function basketShippingCost(gifts: Gift[]): BasketCost {
  const weightByZone: Partial<Record<Zone, number>> = {};
  for (const gift of gifts) {
    assertValidWeight(gift);
    const zone = zoneOf(gift.destination);
    weightByZone[zone] = (weightByZone[zone] ?? 0) + gift.weightKg;
  }

  const byZone: Partial<Record<Zone, number>> = {};
  let subtotal = 0;
  for (const zone of Object.keys(weightByZone) as Zone[]) {
    const rate = RATES[zone];
    const cost = round2(rate.base + rate.perKg * weightByZone[zone]!);
    byZone[zone] = cost;
    subtotal += cost;
  }
  subtotal = round2(subtotal);
  const discount = gifts.length >= 3 ? Math.round(Math.round(subtotal * 100) / 10) / 100 : 0;
  return { byZone, subtotal, discount, total: round2(subtotal - discount) };
}
