import type { EmissionLeg, EmissionsReport, EmissionsError, TourResult } from "./types";
const id = (v: unknown): v is string => typeof v === "string" && v.length > 0 && v.trim() === v;
const num = (v: unknown, min: number, max: number): v is number => typeof v === "number" && Number.isSafeInteger(v) && v >= min && v <= max;
export function calculateEmissions(legs: EmissionLeg[]): TourResult<EmissionsReport, EmissionsError> {
  if (!Array.isArray(legs) || !Array.from(legs).every(l => l != null && typeof l === "object" && !Array.isArray(l) && id(l.id) && num(l.distanceKm, 0, 100000) && num(l.gramsPerKm, 0, 100000) && num(l.passengers, 1, 1000))) return { ok: false, code: "INVALID_INPUT" };
  if (new Set(legs.map(l => l.id)).size !== legs.length) return { ok: false, code: "DUPLICATE_ID" };
  const lines = legs.map(l => { const grossGrams = l.distanceKm * l.gramsPerKm; return { id: l.id, grossGrams, perPersonGrams: Math.ceil(grossGrams / l.passengers) }; });
  const grossGrams = lines.reduce((s, l) => s + l.grossGrams, 0);
  return grossGrams > 1000000000 || lines.some(l => l.grossGrams > 1000000000) ? { ok: false, code: "LIMIT_EXCEEDED" } : { ok: true, value: { legs: lines, grossGrams } };
}
