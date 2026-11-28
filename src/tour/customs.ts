import type {
  CustomsAssessment,
  CustomsError,
  CustomsParcel,
  TourResult,
} from "./types";

const isIdentifier = (value: unknown): value is string =>
  typeof value === "string" && value.length > 0 && value.trim() === value;

const isIntegerInRange = (value: unknown, min: number, max: number): value is number =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= min && value <= max;

export function assessCustoms(
  parcels: CustomsParcel[],
): TourResult<CustomsAssessment, CustomsError> {
  if (!Array.isArray(parcels)) return { ok: false, code: "INVALID_INPUT" };

  for (const parcel of parcels) {
    if (
      parcel === null || typeof parcel !== "object" || Array.isArray(parcel) ||
      !isIdentifier(parcel.id) ||
      (parcel.zone !== "domestic" && parcel.zone !== "regional" && parcel.zone !== "international") ||
      (parcel.category !== "gift" && parcel.category !== "food" && parcel.category !== "toy") ||
      !isIntegerInRange(parcel.valueCents, 0, 1_000_000) ||
      !isIntegerInRange(parcel.weightGrams, 1, 1_000_000)
    ) return { ok: false, code: "INVALID_INPUT" };
  }

  const ids = new Set<string>();
  for (const parcel of parcels) {
    if (ids.has(parcel.id)) return { ok: false, code: "DUPLICATE_ID" };
    ids.add(parcel.id);
  }

  const lines: CustomsAssessment["lines"] = [];
  let totalDutyCents = 0;
  for (const parcel of parcels) {
    const base = parcel.zone === "domestic" ? 0 : parcel.zone === "regional" ? 5 : 12;
    const surcharge = parcel.category === "food" ? 3 : parcel.category === "toy" ? 1 : 0;
    const dutyCents = parcel.category === "gift" && parcel.valueCents <= 5_000
      ? 0
      : Math.ceil(parcel.valueCents * (base + surcharge) / 100);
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
