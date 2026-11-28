import type { BatteryLeg, BatteryReport, ChargingError, TourResult } from "./types";

const integer = (n: unknown, min: number, max: number): n is number =>
  Number.isSafeInteger(n) && (n as number) >= min && (n as number) <= max;
const id = (s: unknown): s is string => typeof s === "string" && s.length > 0 && s.trim() === s;

export function simulateBattery(legs: BatteryLeg[], capacity: number, initialCharge: number): TourResult<BatteryReport, ChargingError> {
  if (!Array.isArray(legs) || !integer(capacity, 0, 1_000_000) ||
    !integer(initialCharge, 0, 1_000_000) || initialCharge > capacity) return { ok: false, code: "INVALID_INPUT" };
  for (const leg of legs) {
    if (!leg || typeof leg !== "object" || Array.isArray(leg) || !id(leg.id) ||
      !integer(leg.consumption, 0, 1_000_000) || !integer(leg.chargeAfter, 0, 1_000_000)) return { ok: false, code: "INVALID_INPUT" };
  }
  if (new Set(legs.map(l => l.id)).size !== legs.length) return { ok: false, code: "DUPLICATE_ID" };
  const completed: BatteryReport["completed"] = [];
  let finalCharge = initialCharge;
  let stoppedAt: string | null = null;
  for (const leg of legs) {
    if (finalCharge < leg.consumption) { stoppedAt = leg.id; break; }
    const before = finalCharge;
    finalCharge = Math.min(capacity, finalCharge - leg.consumption + leg.chargeAfter);
    completed.push({ id: leg.id, before, after: finalCharge });
  }
  return { ok: true, value: { completed, stoppedAt, finalCharge } };
}
