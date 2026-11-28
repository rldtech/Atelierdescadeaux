import type { Rule } from "./types.js";

export const MAX_WEIGHT_KG = 30;

export const maxWeightRule: Rule = (gift) =>
  gift.weightKg > MAX_WEIGHT_KG
    ? {
        code: "MAX_WEIGHT",
        giftId: gift.id,
        message: `Le poids maximal autorisé est de ${MAX_WEIGHT_KG} kg.`,
      }
    : null;
