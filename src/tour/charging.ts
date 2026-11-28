import type { BatteryLeg, BatteryReport, ChargingError, TourResult } from "./types";
const integer = (n: unknown, min: number, max: number) => typeof n === "number" && Number.isSafeInteger(n) && n >= min && n <= max;
const id = (s: unknown) => typeof s === "string" && s.length > 0 && s.trim() === s;
export function simulateBattery(legs: BatteryLeg[], capacity: number, initialCharge: number): TourResult<BatteryReport, ChargingError> {
  if (!integer(capacity, 0, 1000000) || !integer(initialCharge, 0, 1000000) || initialCharge > capacity || !Array.isArray(legs) || !Array.from(legs).every(l => l !== null && typeof l === "object" && !Array.isArray(l) && id(l.id) && integer(l.consumption, 0, 1000000) && integer(l.chargeAfter, 0, 1000000))) return { ok: false, code: "INVALID_INPUT" };
  if (new Set(legs.map(l => l.id)).size !== legs.length) return { ok: false, code: "DUPLICATE_ID" };
  let charge = initialCharge, stoppedAt: string | null = null;
  const completed: BatteryReport["completed"] = [];
  for (const l of legs) {
    if (charge < l.consumption) { stoppedAt = l.id; break; }
    const before = charge;
    charge = Math.min(capacity, charge - l.consumption + l.chargeAfter);
    completed.push({ id: l.id, before, after: charge });
  }
  return { ok: true, value: { completed, stoppedAt, finalCharge: charge } };
}
