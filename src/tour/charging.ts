import type { BatteryLeg, BatteryReport, ChargingError, TourResult } from "./types";

const integer = (value: unknown): value is number =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= 0 && value <= 1_000_000;
const id = (value: unknown): value is string =>
  typeof value === "string" && value.length > 0 && value.trim() === value;

export function simulateBattery(legs: BatteryLeg[], capacity: number, initialCharge: number): TourResult<BatteryReport, ChargingError> {
  if (!Array.isArray(legs) || !integer(capacity) || !integer(initialCharge) || initialCharge > capacity) {
    return { ok: false, code: "INVALID_INPUT" };
  }
  for (const leg of legs) {
    if (!leg || typeof leg !== "object" || !id(leg.id) || !integer(leg.consumption) || !integer(leg.chargeAfter)) {
      return { ok: false, code: "INVALID_INPUT" };
    }
  }
  if (new Set(legs.map((leg) => leg.id)).size !== legs.length) return { ok: false, code: "DUPLICATE_ID" };
  const completed: BatteryReport["completed"] = [];
  let finalCharge = initialCharge;
  let stoppedAt: string | null = null;
  for (const leg of legs) {
    if (finalCharge < leg.consumption) { stoppedAt = leg.id; break; }
    const before = finalCharge;
    finalCharge = Math.min(capacity, before - leg.consumption + leg.chargeAfter);
    completed.push({ id: leg.id, before, after: finalCharge });
  }
  return { ok: true, value: { completed, stoppedAt, finalCharge } };
}
