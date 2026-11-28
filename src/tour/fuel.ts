import type { FuelLeg, FuelPlan, FuelError, TourResult } from "./types";

const integer = (n: unknown, min: number, max: number): n is number =>
  Number.isSafeInteger(n) && (n as number) >= min && (n as number) <= max;
const id = (s: unknown): s is string => typeof s === "string" && s.length > 0 && s.trim() === s;

export function priceFuel(legs: FuelLeg[], unitPriceCents: number): TourResult<FuelPlan, FuelError> {
  if (!Array.isArray(legs) || !integer(unitPriceCents, 0, 100_000)) return { ok: false, code: "INVALID_INPUT" };
  for (const leg of legs) {
    if (!leg || typeof leg !== "object" || Array.isArray(leg) || !id(leg.id) ||
      !integer(leg.distanceKm, 1, 10_000) || !integer(leg.loadKg, 0, 10_000) ||
      !integer(leg.temperatureC, -80, 60) || !["flat", "hills", "mountains"].includes(leg.terrain)) return { ok: false, code: "INVALID_INPUT" };
  }
  if (new Set(legs.map(l => l.id)).size !== legs.length) return { ok: false, code: "DUPLICATE_ID" };
  let totalUnits = 0;
  let totalCostCents = 0;
  const lines = legs.map(leg => {
    const factor = leg.terrain === "flat" ? 1 : leg.terrain === "hills" ? 2 : 3;
    const units = Math.ceil(leg.distanceKm * (100 + leg.loadKg) * factor * (leg.temperatureC < 0 ? 2 : 1) / 1000);
    const costCents = units * unitPriceCents;
    totalUnits += units;
    totalCostCents += costCents;
    return { id: leg.id, units, costCents };
  });
  if (totalUnits > 1_000_000_000 || totalCostCents > 1_000_000_000) return { ok: false, code: "LIMIT_EXCEEDED" };
  return { ok: true, value: { legs: lines, totalUnits, totalCostCents } };
}
