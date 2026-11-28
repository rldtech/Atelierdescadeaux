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
    if (seen.has(gift.id)) {
      rejected.push({ giftId: gift.id, code: "DUPLICATE_ID" });
      continue;
    }
    seen.add(gift.id);
    if (!Number.isFinite(gift.weightKg) || gift.weightKg <= 0) {
      rejected.push({ giftId: gift.id, code: "INVALID_WEIGHT" });
      continue;
    }
    const error = validateGift(gift, rules)[0];
    if (error) {
      rejected.push({ giftId: gift.id, code: error.code });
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
    const label = count === 1 ? "cadeau" : "cadeaux";
    return `Colis ${parcel.id}${flags} (${count} ${label}, ${parcel.weightKg.toFixed(3)} kg): ${euros(manifest.pricing.lines[index]!.cost)}`;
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
