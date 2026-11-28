import type { FuelError, FuelLeg, FuelPlan, TourResult } from "./types";

const integer = (value: unknown, min: number, max: number): value is number =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= min && value <= max;
const identifier = (value: unknown): value is string =>
  typeof value === "string" && value.length > 0 && value.trim() === value;

export function priceFuel(legs: FuelLeg[], unitPriceCents: number): TourResult<FuelPlan, FuelError> {
  if (!Array.isArray(legs) || !integer(unitPriceCents, 0, 100_000)) return { ok: false, code: "INVALID_INPUT" };
  for (const leg of legs) {
    if (!leg || typeof leg !== "object" || Array.isArray(leg) || !identifier(leg.id) ||
      !integer(leg.distanceKm, 1, 10_000) || !integer(leg.loadKg, 0, 10_000) ||
      !integer(leg.temperatureC, -80, 60) ||
      (leg.terrain !== "flat" && leg.terrain !== "hills" && leg.terrain !== "mountains")) {
      return { ok: false, code: "INVALID_INPUT" };
    }
  }
  if (new Set(legs.map((leg) => leg.id)).size !== legs.length) return { ok: false, code: "DUPLICATE_ID" };
  const result: FuelPlan = { legs: [], totalUnits: 0, totalCostCents: 0 };
  for (const leg of legs) {
    const terrainFactor = leg.terrain === "flat" ? 1 : leg.terrain === "hills" ? 2 : 3;
    const units = Math.ceil(leg.distanceKm * (100 + leg.loadKg) * terrainFactor * (leg.temperatureC < 0 ? 2 : 1) / 1000);
    const costCents = units * unitPriceCents;
    result.legs.push({ id: leg.id, units, costCents });
    result.totalUnits += units;
    result.totalCostCents += costCents;
    if (result.totalUnits > 1_000_000_000 || result.totalCostCents > 1_000_000_000) {
      return { ok: false, code: "LIMIT_EXCEEDED" };
    }
  }
  return { ok: true, value: result };
}
