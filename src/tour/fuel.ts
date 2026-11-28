import type { FuelLeg, FuelPlan, FuelError, TourResult } from "./types";

const integer = (n: unknown, min: number, max: number): n is number =>
  typeof n === "number" && Number.isSafeInteger(n) && n >= min && n <= max;
const id = (s: unknown): s is string => typeof s === "string" && s.length > 0 && s.trim() === s;

export function priceFuel(legs: FuelLeg[], unitPriceCents: number): TourResult<FuelPlan, FuelError> {
  if (!Array.isArray(legs) || !integer(unitPriceCents, 0, 100000) || Array.from(legs).some(l =>
    !l || typeof l !== "object" || Array.isArray(l) || !id(l.id) ||
    !integer(l.distanceKm, 1, 10000) || !integer(l.loadKg, 0, 10000) ||
    !integer(l.temperatureC, -80, 60) || !["flat", "hills", "mountains"].includes(l.terrain))) {
    return { ok: false, code: "INVALID_INPUT" };
  }
  if (new Set(legs.map(l => l.id)).size !== legs.length) return { ok: false, code: "DUPLICATE_ID" };
  let totalUnits = 0;
  let totalCostCents = 0;
  const result = legs.map(l => {
    const factor = l.terrain === "flat" ? 1 : l.terrain === "hills" ? 2 : 3;
    const units = Math.ceil(l.distanceKm * (100 + l.loadKg) * factor * (l.temperatureC < 0 ? 2 : 1) / 1000);
    const costCents = units * unitPriceCents;
    totalUnits += units;
    totalCostCents += costCents;
    return { id: l.id, units, costCents };
  });
  if (totalUnits > 1_000_000_000 || totalCostCents > 1_000_000_000) return { ok: false, code: "LIMIT_EXCEEDED" };
  return { ok: true, value: { legs: result, totalUnits, totalCostCents } };
}
