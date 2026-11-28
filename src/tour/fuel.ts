import type { FuelLeg, FuelPlan, FuelError, TourResult } from "./types";
const integer = (n: unknown, min: number, max: number) => typeof n === "number" && Number.isSafeInteger(n) && n >= min && n <= max;
const id = (s: unknown) => typeof s === "string" && s.length > 0 && s.trim() === s;
export function priceFuel(legs: FuelLeg[], unitPriceCents: number): TourResult<FuelPlan, FuelError> {
  if (!integer(unitPriceCents, 0, 100000) || !Array.isArray(legs) || !Array.from(legs).every(l => l !== null && typeof l === "object" && !Array.isArray(l) && id(l.id) && integer(l.distanceKm, 1, 10000) && integer(l.loadKg, 0, 10000) && integer(l.temperatureC, -80, 60) && ["flat", "hills", "mountains"].includes(l.terrain))) return { ok: false, code: "INVALID_INPUT" };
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
