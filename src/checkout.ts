import type { Gift } from "./gift.js";
import { basketShippingCost } from "./shipping.js";
import type { Zone } from "./zones.js";

export interface Quote {
  giftCount: number;
  byZone: Partial<Record<Zone, number>>;
  subtotal: number;
  discount: number;
  total: number;
}

/** Shipping quote for a sleigh load. */
export function quote(gifts: Gift[]): Quote {
  const { byZone, subtotal, discount, total } = basketShippingCost(gifts);
  return { giftCount: gifts.length, byZone, subtotal, discount, total };
}
