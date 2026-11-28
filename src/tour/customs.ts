import type { CustomsAssessment, CustomsError, CustomsParcel, TourResult } from "./types";

const integer = (value: unknown, min: number, max: number): value is number =>
  Number.isSafeInteger(value) && (value as number) >= min && (value as number) <= max;
const id = (value: unknown): value is string =>
  typeof value === "string" && value.length > 0 && value.trim() === value;

export function assessCustoms(parcels: CustomsParcel[]): TourResult<CustomsAssessment, CustomsError> {
  if (!Array.isArray(parcels)) return { ok: false, code: "INVALID_INPUT" };
  const input = Array.from(parcels);
  if (!input.every(p => p !== null && typeof p === "object" && !Array.isArray(p) &&
    id(p.id) && ["domestic", "regional", "international"].includes(p.zone) &&
    ["gift", "food", "toy"].includes(p.category) &&
    integer(p.valueCents, 0, 1_000_000) && integer(p.weightGrams, 1, 1_000_000))) {
    return { ok: false, code: "INVALID_INPUT" };
  }
  if (new Set(input.map(p => p.id)).size !== input.length) return { ok: false, code: "DUPLICATE_ID" };
  let totalDutyCents = 0;
  const lines = input.map(p => {
    const rate = (p.zone === "domestic" ? 0 : p.zone === "regional" ? 5 : 12) +
      (p.category === "food" ? 3 : p.category === "toy" ? 1 : 0);
    const dutyCents = p.category === "gift" && p.valueCents <= 5000 ? 0 : Math.ceil(p.valueCents * rate / 100);
    totalDutyCents += dutyCents;
    return {
      id: p.id, dutyCents,
      inspection: (p.zone === "international" && p.valueCents > 20_000) ||
        (p.category === "food" && p.weightGrams > 10_000),
    };
  });
  return totalDutyCents > 10_000_000
    ? { ok: false, code: "LIMIT_EXCEEDED" }
    : { ok: true, value: { lines, totalDutyCents } };
}
