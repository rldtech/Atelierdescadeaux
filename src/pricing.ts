import type { Parcel } from "./packing.js";
import { round2 } from "./shipping.js";
import { RATES } from "./zones.js";

export const FRAGILE_SURCHARGE = 2;
export const OVERSIZE_SURCHARGE = 15;
export const DISCOUNT_CAP = 20;

export interface PricedParcel {
  parcelId: string;
  cost: number;
}

export interface Pricing {
  lines: PricedParcel[];
  subtotal: number;
  discountRate: number;
  discount: number;
  total: number;
}

export function priceParcels(parcels: Parcel[]): Pricing {
  const lines = parcels.map((parcel) => {
    const rate = RATES[parcel.zone];
    return {
      parcelId: parcel.id,
      cost: round2(
        rate.base + rate.perKg * parcel.weightKg
          + (parcel.fragile ? FRAGILE_SURCHARGE : 0)
          + (parcel.oversize ? OVERSIZE_SURCHARGE : 0),
      ),
    };
  });
  const subtotal = round2(lines.reduce((sum, line) => sum + line.cost, 0));
  const discountRate = parcels.length >= 8 ? 0.1 : parcels.length >= 4 ? 0.05 : 0;
  const discount = Math.min(DISCOUNT_CAP, round2(subtotal * discountRate));
  const total = round2(subtotal - discount);
  return { lines, subtotal, discountRate, discount, total };
}
