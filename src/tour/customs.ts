import type { CustomsAssessment, CustomsError, CustomsParcel, TourResult } from "./types";

const isId = (value: unknown): value is string =>
  typeof value === "string" && value.length > 0 && value.trim() === value;
const isInteger = (value: unknown, min: number, max: number): value is number =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= min && value <= max;

export function assessCustoms(
  parcels: CustomsParcel[],
): TourResult<CustomsAssessment, CustomsError> {
  if (!Array.isArray(parcels)) return { ok: false, code: "INVALID_INPUT" };
  for (const parcel of parcels) {
    if (
      !parcel || typeof parcel !== "object" || Array.isArray(parcel) ||
      !isId(parcel.id) ||
      !["domestic", "regional", "international"].includes(parcel.zone) ||
      !["gift", "food", "toy"].includes(parcel.category) ||
      !isInteger(parcel.valueCents, 0, 1_000_000) ||
      !isInteger(parcel.weightGrams, 1, 1_000_000)
    ) return { ok: false, code: "INVALID_INPUT" };
  }
  if (new Set(parcels.map((parcel) => parcel.id)).size !== parcels.length) {
    return { ok: false, code: "DUPLICATE_ID" };
  }

  const lines: CustomsAssessment["lines"] = [];
  let totalDutyCents = 0;
  for (const parcel of parcels) {
    const rate = (parcel.zone === "domestic" ? 0 : parcel.zone === "regional" ? 5 : 12) +
      (parcel.category === "food" ? 3 : parcel.category === "toy" ? 1 : 0);
    const dutyCents = parcel.category === "gift" && parcel.valueCents <= 5_000
      ? 0 : Math.ceil(parcel.valueCents * rate / 100);
    totalDutyCents += dutyCents;
    if (totalDutyCents > 10_000_000) return { ok: false, code: "LIMIT_EXCEEDED" };
    lines.push({
      id: parcel.id,
      dutyCents,
      inspection: (parcel.zone === "international" && parcel.valueCents > 20_000) ||
        (parcel.category === "food" && parcel.weightGrams > 10_000),
    });
  }
  return { ok: true, value: { lines, totalDutyCents } };
}
