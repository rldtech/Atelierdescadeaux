import type { EmissionLeg, EmissionsReport, EmissionsError, TourResult } from "./types";

const id = (v: unknown): v is string => typeof v === "string" && v.length > 0 && v.trim() === v;
const int = (v: unknown, min: number, max: number): v is number => Number.isSafeInteger(v) && (v as number) >= min && (v as number) <= max;

export function calculateEmissions(legs: EmissionLeg[]): TourResult<EmissionsReport, EmissionsError> {
  if (!Array.isArray(legs) || !Array.from(legs).every(l => l !== null && typeof l === "object" && id(l.id) && int(l.distanceKm, 0, 100000) && int(l.gramsPerKm, 0, 100000) && int(l.passengers, 1, 1000))) return { ok: false, code: "INVALID_INPUT" };
  if (new Set(legs.map(l => l.id)).size !== legs.length) return { ok: false, code: "DUPLICATE_ID" };
  let grossGrams = 0;
  const result = legs.map(l => {
    const gross = l.distanceKm * l.gramsPerKm;
    grossGrams += gross;
    return { id: l.id, grossGrams: gross, perPersonGrams: Math.ceil(gross / l.passengers) };
  });
  return grossGrams > 1000000000 ? { ok: false, code: "LIMIT_EXCEEDED" } : { ok: true, value: { legs: result, grossGrams } };
}
