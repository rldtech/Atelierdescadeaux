import type { Gift } from "./gift.js";
import { RATES, zoneOf } from "./zones.js";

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
