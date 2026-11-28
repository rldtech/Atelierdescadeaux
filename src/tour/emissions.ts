import type { EmissionLeg, EmissionsReport, EmissionsError, TourResult } from "./types";

const integer = (n: unknown, min: number, max: number): n is number =>
  typeof n === "number" && Number.isSafeInteger(n) && n >= min && n <= max;
const id = (s: unknown): s is string => typeof s === "string" && s.length > 0 && s.trim() === s;

export function calculateEmissions(legs: EmissionLeg[]): TourResult<EmissionsReport, EmissionsError> {
  if (!Array.isArray(legs)) return { ok: false, code: "INVALID_INPUT" };
  for (const leg of legs) {
    if (!leg || typeof leg !== "object" || Array.isArray(leg) || !id(leg.id) ||
        !integer(leg.distanceKm, 0, 100_000) || !integer(leg.gramsPerKm, 0, 100_000) ||
        !integer(leg.passengers, 1, 1000)) return { ok: false, code: "INVALID_INPUT" };
  }
  if (new Set(legs.map(l => l.id)).size !== legs.length) return { ok: false, code: "DUPLICATE_ID" };
  let grossGrams = 0;
  const result: EmissionsReport["legs"] = [];
  for (const leg of legs) {
    const gross = leg.distanceKm * leg.gramsPerKm;
    grossGrams += gross;
    if (gross > 1_000_000_000 || grossGrams > 1_000_000_000) return { ok: false, code: "LIMIT_EXCEEDED" };
    result.push({ id: leg.id, grossGrams: gross, perPersonGrams: Math.ceil(gross / leg.passengers) });
  }
  return { ok: true, value: { legs: result, grossGrams } };
}
