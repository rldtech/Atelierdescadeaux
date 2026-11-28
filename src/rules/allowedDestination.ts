import { normalizeDestination } from "../zones.js";
import type { Rule } from "./types.js";

export const ALLOWED_DESTINATIONS = ["FR", "BE", "DE", "ES", "IT", "GB", "CA", "US", "JP"];

export const allowedDestinationRule: Rule = (gift) =>
  ALLOWED_DESTINATIONS.includes(normalizeDestination(gift.destination))
    ? null
    : {
        code: "DESTINATION_NOT_ALLOWED",
        giftId: gift.id,
        message: `Destination non autorisée : "${gift.destination}".`,
      };
