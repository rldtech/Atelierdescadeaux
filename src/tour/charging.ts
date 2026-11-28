import type { BatteryLeg, BatteryReport, ChargingError, TourResult } from "./types";
const id = (v: unknown): v is string => typeof v === "string" && v.length > 0 && v.trim() === v;
const num = (v: unknown, min: number, max: number): v is number => typeof v === "number" && Number.isSafeInteger(v) && v >= min && v <= max;
export function simulateBattery(legs: BatteryLeg[], capacity: number, initialCharge: number): TourResult<BatteryReport, ChargingError> {
  if (!Array.isArray(legs) || !num(capacity, 0, 1000000) || !num(initialCharge, 0, 1000000) || initialCharge > capacity || !Array.from(legs).every(l => l != null && typeof l === "object" && !Array.isArray(l) && id(l.id) && num(l.consumption, 0, 1000000) && num(l.chargeAfter, 0, 1000000))) return { ok: false, code: "INVALID_INPUT" };
  if (new Set(legs.map(l => l.id)).size !== legs.length) return { ok: false, code: "DUPLICATE_ID" };
  let charge = initialCharge, stoppedAt: string | null = null;
  const completed: BatteryReport["completed"] = [];
  for (const l of legs) {
    if (charge < l.consumption) { stoppedAt = l.id; break; }
    const before = charge; charge = Math.min(capacity, charge - l.consumption + l.chargeAfter);
    completed.push({ id: l.id, before, after: charge });
  }
  return { ok: true, value: { completed, stoppedAt, finalCharge: charge } };
}
