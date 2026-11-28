import type { BatteryLeg, BatteryReport, ChargingError, TourResult } from "./types";

const integer = (value: unknown): value is number =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= 0 && value <= 1000000;
const identifier = (value: unknown): value is string =>
  typeof value === "string" && value.length > 0 && value.trim() === value;

export function simulateBattery(
  legs: BatteryLeg[], capacity: number, initialCharge: number,
): TourResult<BatteryReport, ChargingError> {
  if (!Array.isArray(legs) || !integer(capacity) || !integer(initialCharge) || initialCharge > capacity) {
    return { ok: false, code: "INVALID_INPUT" };
  }
  for (const leg of legs) {
    if (!leg || typeof leg !== "object" || Array.isArray(leg) || !identifier(leg.id) ||
        !integer(leg.consumption) || !integer(leg.chargeAfter)) {
      return { ok: false, code: "INVALID_INPUT" };
    }
  }
  if (new Set(legs.map(leg => leg.id)).size !== legs.length) {
    return { ok: false, code: "DUPLICATE_ID" };
  }
  const completed: BatteryReport["completed"] = [];
  let charge = initialCharge;
  for (const leg of legs) {
    if (charge < leg.consumption) {
      return { ok: true, value: { completed, stoppedAt: leg.id, finalCharge: charge } };
    }
    const before = charge;
    charge = Math.min(capacity, charge - leg.consumption + leg.chargeAfter);
    completed.push({ id: leg.id, before, after: charge });
  }
  return { ok: true, value: { completed, stoppedAt: null, finalCharge: charge } };
}
