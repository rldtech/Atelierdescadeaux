import type { Gift } from "../gift.js";

export interface ValidationError {
  /** Stable machine-readable code, e.g. "MAX_WEIGHT". */
  code: string;
  giftId: string;
  message: string;
}

/** A rule returns null when the gift is valid, or one error otherwise. */
export type Rule = (gift: Gift) => ValidationError | null;
