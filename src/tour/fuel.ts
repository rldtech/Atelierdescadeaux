import type { FuelError, FuelLeg, FuelPlan, TourResult } from "./types";

const integerIn = (value: unknown, min: number, max: number): value is number =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= min && value <= max;
const validId = (value: unknown): value is string =>
  typeof value === "string" && value.length > 0 && value.trim() === value;

export function priceFuel(
  legs: FuelLeg[], unitPriceCents: number,
): TourResult<FuelPlan, FuelError> {
  if (!Array.isArray(legs) || !integerIn(unitPriceCents, 0, 100_000)) {
    return { ok: false, code: "INVALID_INPUT" };
  }
  for (const leg of legs) {
    if (!leg || typeof leg !== "object" || Array.isArray(leg) || !validId(leg.id) ||
      !integerIn(leg.distanceKm, 1, 10_000) ||
      !["flat", "hills", "mountains"].includes(leg.terrain) ||
      !integerIn(leg.temperatureC, -80, 60) || !integerIn(leg.loadKg, 0, 10_000)) {
      return { ok: false, code: "INVALID_INPUT" };
    }
  }
  const ids = new Set<string>();
  for (const leg of legs) {
    if (ids.has(leg.id)) return { ok: false, code: "DUPLICATE_ID" };
    ids.add(leg.id);
  }
  let totalUnits = 0;
  let totalCostCents = 0;
  const lines: FuelPlan["legs"] = [];
  for (const leg of legs) {
    const terrainFactor = leg.terrain === "flat" ? 1 : leg.terrain === "hills" ? 2 : 3;
    const units = Math.ceil(leg.distanceKm * (100 + leg.loadKg) * terrainFactor *
      (leg.temperatureC < 0 ? 2 : 1) / 1000);
    const costCents = units * unitPriceCents;
    totalUnits += units;
    totalCostCents += costCents;
    if (totalUnits > 1_000_000_000 || totalCostCents > 1_000_000_000) {
      return { ok: false, code: "LIMIT_EXCEEDED" };
    }
    lines.push({ id: leg.id, units, costCents });
  }
  return { ok: true, value: { legs: lines, totalUnits, totalCostCents } };
}
