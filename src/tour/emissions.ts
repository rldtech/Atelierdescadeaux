import type { EmissionLeg, EmissionsReport, EmissionsError, TourResult } from "./types";
const integer = (n: unknown, min: number, max: number) => typeof n === "number" && Number.isSafeInteger(n) && n >= min && n <= max;
const id = (s: unknown) => typeof s === "string" && s.length > 0 && s.trim() === s;
export function calculateEmissions(legs: EmissionLeg[]): TourResult<EmissionsReport, EmissionsError> {
  if (!Array.isArray(legs) || !Array.from(legs).every(l => l !== null && typeof l === "object" && !Array.isArray(l) && id(l.id) && integer(l.distanceKm, 0, 100000) && integer(l.gramsPerKm, 0, 100000) && integer(l.passengers, 1, 1000))) return { ok: false, code: "INVALID_INPUT" };
  if (new Set(legs.map(l => l.id)).size !== legs.length) return { ok: false, code: "DUPLICATE_ID" };
  let grossGrams = 0;
  const result = legs.map(l => {
    const gross = l.distanceKm * l.gramsPerKm;
    grossGrams += gross;
    return { id: l.id, grossGrams: gross, perPersonGrams: Math.ceil(gross / l.passengers) };
  });
  return grossGrams > 1000000000 ? { ok: false, code: "LIMIT_EXCEEDED" } : { ok: true, value: { legs: result, grossGrams } };
}
