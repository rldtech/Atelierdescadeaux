import type { BatteryLeg, BatteryReport, ChargingError, TourResult } from "./types";

const id = (v: unknown): v is string => typeof v === "string" && v.length > 0 && v.trim() === v;
const int = (v: unknown, min: number, max: number): v is number => Number.isSafeInteger(v) && (v as number) >= min && (v as number) <= max;

export function simulateBattery(legs: BatteryLeg[], capacity: number, initialCharge: number): TourResult<BatteryReport, ChargingError> {
  if (!int(capacity, 0, 1000000) || !int(initialCharge, 0, 1000000) || initialCharge > capacity || !Array.isArray(legs) || !Array.from(legs).every(l => l !== null && typeof l === "object" && id(l.id) && int(l.consumption, 0, 1000000) && int(l.chargeAfter, 0, 1000000))) return { ok: false, code: "INVALID_INPUT" };
  if (new Set(legs.map(l => l.id)).size !== legs.length) return { ok: false, code: "DUPLICATE_ID" };
  let finalCharge = initialCharge, stoppedAt: string | null = null;
  const completed: BatteryReport["completed"] = [];
  for (const l of legs) {
    if (finalCharge < l.consumption) { stoppedAt = l.id; break; }
    const before = finalCharge;
    finalCharge = Math.min(capacity, finalCharge - l.consumption + l.chargeAfter);
    completed.push({ id: l.id, before, after: finalCharge });
  }
  return { ok: true, value: { completed, stoppedAt, finalCharge } };
}
