import type { EmissionLeg, EmissionsError, EmissionsReport, TourResult } from "./types";

const integer = (value: unknown, min: number, max: number): value is number =>
  Number.isSafeInteger(value) && (value as number) >= min && (value as number) <= max;
const id = (value: unknown): value is string =>
  typeof value === "string" && value.length > 0 && value.trim() === value;

export function calculateEmissions(legs: EmissionLeg[]): TourResult<EmissionsReport, EmissionsError> {
  if (!Array.isArray(legs)) return { ok: false, code: "INVALID_INPUT" };
  const input = Array.from(legs);
  if (!input.every(l => l !== null && typeof l === "object" && !Array.isArray(l) && id(l.id) &&
    integer(l.distanceKm, 0, 100_000) && integer(l.gramsPerKm, 0, 100_000) && integer(l.passengers, 1, 1000))) {
    return { ok: false, code: "INVALID_INPUT" };
  }
  if (new Set(input.map(l => l.id)).size !== input.length) return { ok: false, code: "DUPLICATE_ID" };
  let grossGrams = 0;
  const result = input.map(l => {
    const gross = l.distanceKm * l.gramsPerKm;
    grossGrams += gross;
    return { id: l.id, grossGrams: gross, perPersonGrams: Math.ceil(gross / l.passengers) };
  });
  if (grossGrams > 1_000_000_000 || result.some(l => l.grossGrams > 1_000_000_000)) {
    return { ok: false, code: "LIMIT_EXCEEDED" };
  }
  return { ok: true, value: { legs: result, grossGrams } };
}
