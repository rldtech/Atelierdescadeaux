import type { CustomsParcel, CustomsAssessment, CustomsError, TourResult } from "./types";

const integer = (n: unknown, min: number, max: number): n is number =>
  typeof n === "number" && Number.isSafeInteger(n) && n >= min && n <= max;
const id = (s: unknown): s is string => typeof s === "string" && s.length > 0 && s.trim() === s;

export function assessCustoms(parcels: CustomsParcel[]): TourResult<CustomsAssessment, CustomsError> {
  if (!Array.isArray(parcels)) return { ok: false, code: "INVALID_INPUT" };
  for (const p of parcels) {
    if (!p || typeof p !== "object" || Array.isArray(p) || !id(p.id) ||
        !["domestic", "regional", "international"].includes(p.zone) ||
        !["gift", "food", "toy"].includes(p.category) ||
        !integer(p.valueCents, 0, 1_000_000) || !integer(p.weightGrams, 1, 1_000_000)) {
      return { ok: false, code: "INVALID_INPUT" };
    }
  }
  if (new Set(parcels.map(p => p.id)).size !== parcels.length) return { ok: false, code: "DUPLICATE_ID" };
  let totalDutyCents = 0;
  const lines = parcels.map(p => {
    const rate = (p.zone === "domestic" ? 0 : p.zone === "regional" ? 5 : 12) +
      (p.category === "food" ? 3 : p.category === "toy" ? 1 : 0);
    const dutyCents = p.category === "gift" && p.valueCents <= 5000 ? 0 : Math.ceil(p.valueCents * rate / 100);
    totalDutyCents += dutyCents;
    return { id: p.id, dutyCents, inspection: (p.zone === "international" && p.valueCents > 20_000) || (p.category === "food" && p.weightGrams > 10_000) };
  });
  if (totalDutyCents > 10_000_000) return { ok: false, code: "LIMIT_EXCEEDED" };
  return { ok: true, value: { lines, totalDutyCents } };
}
