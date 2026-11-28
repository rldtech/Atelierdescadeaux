import type { CustomsParcel, CustomsAssessment, CustomsError, TourResult } from "./types";

const id = (v: unknown): v is string => typeof v === "string" && v.length > 0 && v.trim() === v;
const num = (v: unknown, min: number, max: number): v is number => typeof v === "number" && Number.isSafeInteger(v) && v >= min && v <= max;

export function assessCustoms(parcels: CustomsParcel[]): TourResult<CustomsAssessment, CustomsError> {
  if (!Array.isArray(parcels) || !Array.from(parcels).every(p => p != null && typeof p === "object" && !Array.isArray(p) && id(p.id) && ["domestic", "regional", "international"].includes(p.zone) && ["gift", "food", "toy"].includes(p.category) && num(p.valueCents, 0, 1000000) && num(p.weightGrams, 1, 1000000))) return { ok: false, code: "INVALID_INPUT" };
  if (new Set(parcels.map(p => p.id)).size !== parcels.length) return { ok: false, code: "DUPLICATE_ID" };
  const lines = parcels.map(p => {
    const rate = (p.zone === "domestic" ? 0 : p.zone === "regional" ? 5 : 12) + (p.category === "food" ? 3 : p.category === "toy" ? 1 : 0);
    return { id: p.id, dutyCents: p.category === "gift" && p.valueCents <= 5000 ? 0 : Math.ceil(p.valueCents * rate / 100), inspection: (p.zone === "international" && p.valueCents > 20000) || (p.category === "food" && p.weightGrams > 10000) };
  });
  const totalDutyCents = lines.reduce((sum, line) => sum + line.dutyCents, 0);
  return totalDutyCents > 10000000 ? { ok: false, code: "LIMIT_EXCEEDED" } : { ok: true, value: { lines, totalDutyCents } };
}
