import type { Gift } from "./gift.js";
import { round2, shippingCost } from "./shipping.js";

export interface QuoteLine {
  giftId: string;
  giftName: string;
  cost: number;
}

export interface Quote {
  lines: QuoteLine[];
  total: number;
}

/** Shipping quote for a sleigh load: today, every gift is shipped separately. */
export function quote(gifts: Gift[]): Quote {
  const lines = gifts.map((gift) => ({
    giftId: gift.id,
    giftName: gift.name,
    cost: shippingCost(gift),
  }));
  const total = round2(lines.reduce((sum, line) => sum + line.cost, 0));
  return { lines, total };
}
