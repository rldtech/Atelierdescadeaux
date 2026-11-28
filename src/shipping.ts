import type { Gift } from "./gift.js";
import { RATES, zoneOf, type Zone } from "./zones.js";

export interface BasketCost {
  /** Frais par zone, avant remise, arrondis au centime. Seules les zones présentes figurent. */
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

export function basketShippingCost(gifts: Gift[]): BasketCost {
  const weights = new Map<Zone, number>();
  for (const gift of gifts) {
    assertValidWeight(gift);
    const zone = zoneOf(gift.destination);
    weights.set(zone, (weights.get(zone) ?? 0) + gift.weightKg);
  }

  const byZone: Partial<Record<Zone, number>> = {};
  let subtotal = 0;
  for (const [zone, weight] of weights) {
    const rate = RATES[zone];
    const cost = round2(rate.base + rate.perKg * weight);
    byZone[zone] = cost;
    subtotal += cost;
  }
  subtotal = round2(subtotal);
  const discount = gifts.length >= 3 ? round2(subtotal * 0.1) : 0;
  return { byZone, subtotal, discount, total: round2(subtotal - discount) };
}

/** Shipping cost of a single gift, in euros, rounded to the cent. */
export function shippingCost(gift: Gift): number {
  return basketShippingCost([gift]).total;
}
