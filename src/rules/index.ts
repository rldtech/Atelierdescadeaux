import type { Gift } from "../gift.js";
import { allowedDestinationRule } from "./allowedDestination.js";
import { maxWeightRule } from "./maxWeight.js";
import type { Rule, ValidationError } from "./types.js";

export type { Rule, ValidationError } from "./types.js";

/** Rules applied by default, in this order. */
export const RULES: Rule[] = [maxWeightRule, allowedDestinationRule];

export function validateGift(gift: Gift, rules: Rule[] = RULES): ValidationError[] {
  return rules
    .map((rule) => rule(gift))
    .filter((error): error is ValidationError => error !== null);
}
