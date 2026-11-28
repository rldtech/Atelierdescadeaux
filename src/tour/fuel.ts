import type { FuelError, FuelLeg, FuelPlan, TourResult } from "./types";

const id = (v: unknown): v is string => typeof v === "string" && v.length > 0 && v.trim() === v;
const integer = (v: unknown, min: number, max: number): v is number =>
  typeof v === "number" && Number.isSafeInteger(v) && v >= min && v <= max;
const object = (v: unknown): v is Record<string, unknown> => v !== null && typeof v === "object" && !Array.isArray(v);

export function priceFuel(legs: FuelLeg[], unitPriceCents: number): TourResult<FuelPlan, FuelError> {
  try {
    if (!Array.isArray(legs) || !integer(unitPriceCents, 0, 100000)) return { ok: false, code: "INVALID_INPUT" };
    for (const leg of legs) {
      if (!object(leg) || !id(leg.id) || !integer(leg.distanceKm, 1, 10000) || !integer(leg.loadKg, 0, 10000) ||
          !integer(leg.temperatureC, -80, 60) || (leg.terrain !== "flat" && leg.terrain !== "hills" && leg.terrain !== "mountains"))
        return { ok: false, code: "INVALID_INPUT" };
    }
    if (new Set(legs.map(leg => leg.id)).size !== legs.length) return { ok: false, code: "DUPLICATE_ID" };
    const value: FuelPlan = { legs: [], totalUnits: 0, totalCostCents: 0 };
    for (const leg of legs) {
      const terrain = leg.terrain === "flat" ? 1 : leg.terrain === "hills" ? 2 : 3;
      const units = Math.ceil(leg.distanceKm * (100 + leg.loadKg) * terrain * (leg.temperatureC < 0 ? 2 : 1) / 1000);
      const costCents = units * unitPriceCents;
      value.legs.push({ id: leg.id, units, costCents });
      value.totalUnits += units;
      value.totalCostCents += costCents;
      if (value.totalUnits > 1000000000 || value.totalCostCents > 1000000000)
        return { ok: false, code: "LIMIT_EXCEEDED" };
    }
    return { ok: true, value };
  } catch {
    return { ok: false, code: "INVALID_INPUT" };
  }
}
