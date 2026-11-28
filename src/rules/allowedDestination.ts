import { normalizeDestination } from "../zones.js";
import type { Rule } from "./types.js";

export const ALLOWED_DESTINATIONS = [
  "FR", "BE", "DE", "ES", "IT", "GB", "CA", "US", "JP",
] as const;

export const allowedDestinationRule: Rule = (gift) => {
  const destination = normalizeDestination(gift.destination);

  if (ALLOWED_DESTINATIONS.some((allowed) => allowed === destination)) {
    return null;
  }

  return {
    code: "DESTINATION_NOT_ALLOWED",
    giftId: gift.id,
    message: `Destination "${gift.destination}" non autorisée.`,
  };
};
