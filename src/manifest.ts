import type { Gift } from "./gift.js";
import { packParcels, type Parcel } from "./packing.js";
import { priceParcels, type Pricing } from "./pricing.js";
import { euros } from "./receipt.js";
import { RULES, validateGift, type Rule } from "./rules/index.js";

export interface RejectedGift {
  giftId: string;
  code: string;
}

export interface Manifest {
  parcels: Parcel[];
  pricing: Pricing;
  rejected: RejectedGift[];
}

export function buildManifest(gifts: Gift[], rules: Rule[] = RULES): Manifest {
  const seen = new Set<string>();
  const accepted: Gift[] = [];
  const rejected: RejectedGift[] = [];

  for (const gift of gifts) {
    let code: string | undefined;
    if (seen.has(gift.id)) {
      code = "DUPLICATE_ID";
    } else if (!Number.isFinite(gift.weightKg) || gift.weightKg <= 0) {
      code = "INVALID_WEIGHT";
    } else {
      code = validateGift(gift, rules)[0]?.code;
    }
    seen.add(gift.id);
    if (code !== undefined) {
      rejected.push({ giftId: gift.id, code });
    } else {
      accepted.push(gift);
    }
  }

  const parcels = packParcels(accepted);
  return { parcels, pricing: priceParcels(parcels), rejected };
}

export function formatManifest(manifest: Manifest): string {
  const lines = manifest.parcels.map((parcel, index) => {
    const flags = `${parcel.fragile ? " [fragile]" : ""}${parcel.oversize ? " [hors gabarit]" : ""}`;
    const count = parcel.giftIds.length;
    const cost = manifest.pricing.lines[index];
    if (!cost || cost.parcelId !== parcel.id) {
      throw new Error(`Missing pricing for parcel ${parcel.id}`);
    }
    return `Colis ${parcel.id}${flags} (${count} cadeau${count === 1 ? "" : "x"}, ${parcel.weightKg.toFixed(3)} kg): ${euros(cost.cost)}`;
  });
  lines.push(`Sous-total: ${euros(manifest.pricing.subtotal)}`);
  if (manifest.pricing.discount > 0) {
    lines.push(`Remise volume (${manifest.pricing.discountRate * 100} %): -${euros(manifest.pricing.discount)}`);
  }
  lines.push(`Total: ${euros(manifest.pricing.total)}`);
  if (manifest.rejected.length > 0) {
    lines.push(`Refusés: ${manifest.rejected.map(({ giftId, code }) => `${giftId} (${code})`).join(", ")}`);
  }
  return lines.join("\n");
}
