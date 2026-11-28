import type { FuelLeg, FuelPlan, FuelError, TourResult } from "./types";
const id = (v: unknown): v is string => typeof v === "string" && v.length > 0 && v.trim() === v;
const num = (v: unknown, min: number, max: number): v is number => typeof v === "number" && Number.isSafeInteger(v) && v >= min && v <= max;
export function priceFuel(legs: FuelLeg[], unitPriceCents: number): TourResult<FuelPlan, FuelError> {
  if (!Array.isArray(legs) || !num(unitPriceCents, 0, 100000) || !Array.from(legs).every(l => l != null && typeof l === "object" && !Array.isArray(l) && id(l.id) && num(l.distanceKm, 1, 10000) && num(l.loadKg, 0, 10000) && num(l.temperatureC, -80, 60) && ["flat", "hills", "mountains"].includes(l.terrain))) return { ok: false, code: "INVALID_INPUT" };
  if (new Set(legs.map(l => l.id)).size !== legs.length) return { ok: false, code: "DUPLICATE_ID" };
  const result = legs.map(l => { const units = Math.ceil(l.distanceKm * (100 + l.loadKg) * (l.terrain === "flat" ? 1 : l.terrain === "hills" ? 2 : 3) * (l.temperatureC < 0 ? 2 : 1) / 1000); return { id: l.id, units, costCents: units * unitPriceCents }; });
  const totalUnits = result.reduce((s, l) => s + l.units, 0), totalCostCents = result.reduce((s, l) => s + l.costCents, 0);
  return totalUnits > 1000000000 || totalCostCents > 1000000000 ? { ok: false, code: "LIMIT_EXCEEDED" } : { ok: true, value: { legs: result, totalUnits, totalCostCents } };
}
