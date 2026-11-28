import type { FuelLeg, FuelPlan, FuelError, TourResult } from "./types";

const id = (v: unknown): v is string => typeof v === "string" && v.length > 0 && v.trim() === v;
const int = (v: unknown, min: number, max: number): v is number => Number.isSafeInteger(v) && (v as number) >= min && (v as number) <= max;

export function priceFuel(legs: FuelLeg[], unitPriceCents: number): TourResult<FuelPlan, FuelError> {
  if (!int(unitPriceCents, 0, 100000) || !Array.isArray(legs) || !Array.from(legs).every(l => l !== null && typeof l === "object" && id(l.id) && int(l.distanceKm, 1, 10000) && int(l.loadKg, 0, 10000) && int(l.temperatureC, -80, 60) && ["flat", "hills", "mountains"].includes(l.terrain))) return { ok: false, code: "INVALID_INPUT" };
  if (new Set(legs.map(l => l.id)).size !== legs.length) return { ok: false, code: "DUPLICATE_ID" };
  let totalUnits = 0, totalCostCents = 0;
  const result = legs.map(l => {
    const units = Math.ceil(l.distanceKm * (100 + l.loadKg) * (l.terrain === "flat" ? 1 : l.terrain === "hills" ? 2 : 3) * (l.temperatureC < 0 ? 2 : 1) / 1000);
    const costCents = units * unitPriceCents;
    totalUnits += units; totalCostCents += costCents;
    return { id: l.id, units, costCents };
  });
  return totalUnits > 1000000000 || totalCostCents > 1000000000 ? { ok: false, code: "LIMIT_EXCEEDED" } : { ok: true, value: { legs: result, totalUnits, totalCostCents } };
}
