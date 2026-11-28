import type { FuelError, FuelLeg, FuelPlan, TourResult } from "./types";

const integer = (value: unknown, min: number, max: number): value is number =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= min && value <= max;
const id = (value: unknown): value is string =>
  typeof value === "string" && value.length > 0 && value.trim() === value;

export function priceFuel(legs: FuelLeg[], unitPriceCents: number): TourResult<FuelPlan, FuelError> {
  if (!Array.isArray(legs) || !integer(unitPriceCents, 0, 100_000)) return { ok: false, code: "INVALID_INPUT" };
  for (const leg of legs) {
    if (!leg || typeof leg !== "object" || !id(leg.id) ||
      !integer(leg.distanceKm, 1, 10_000) || !integer(leg.loadKg, 0, 10_000) ||
      !integer(leg.temperatureC, -80, 60) ||
      !["flat", "hills", "mountains"].includes(leg.terrain)) return { ok: false, code: "INVALID_INPUT" };
  }
  if (new Set(legs.map((leg) => leg.id)).size !== legs.length) return { ok: false, code: "DUPLICATE_ID" };
  let totalUnits = 0;
  let totalCostCents = 0;
  const lines = legs.map((leg) => {
    const terrain = leg.terrain === "flat" ? 1 : leg.terrain === "hills" ? 2 : 3;
    const units = Math.ceil(leg.distanceKm * (100 + leg.loadKg) * terrain * (leg.temperatureC < 0 ? 2 : 1) / 1000);
    const costCents = units * unitPriceCents;
    totalUnits += units;
    totalCostCents += costCents;
    return { id: leg.id, units, costCents };
  });
  if (totalUnits > 1_000_000_000 || totalCostCents > 1_000_000_000) return { ok: false, code: "LIMIT_EXCEEDED" };
  return { ok: true, value: { legs: lines, totalUnits, totalCostCents } };
}
