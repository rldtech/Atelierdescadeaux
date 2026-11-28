import { describe, expect, it } from "vitest";
import { priceFuel } from "../src/tour/fuel";
import type { FuelLeg } from "../src/tour/types";

const leg = (id: string, changes: Partial<FuelLeg> = {}): FuelLeg => ({
  id, distanceKm: 1, terrain: "flat", temperatureC: 0, loadKg: 0, ...changes,
});

describe("priceFuel", () => {
  it("rounds each leg separately, applies terrain and cold, and preserves input", () => {
    const legs = [leg("a"), leg("b", { terrain: "hills", temperatureC: -1, distanceKm: 3 }),
      leg("c", { terrain: "mountains", loadKg: 1 })];
    const before = structuredClone(legs);
    expect(priceFuel(legs, 7)).toEqual({ ok: true, value: {
      legs: [{ id: "a", units: 1, costCents: 7 }, { id: "b", units: 2, costCents: 14 },
        { id: "c", units: 1, costCents: 7 }], totalUnits: 4, totalCostCents: 28,
    } });
    expect(legs).toEqual(before);
    expect(priceFuel([], 0)).toEqual({ ok: true, value: { legs: [], totalUnits: 0, totalCostCents: 0 } });
  });

  it("validates all inputs before duplicate and limit errors", () => {
    const duplicates = [leg("a"), leg("a")];
    expect(priceFuel(duplicates, 1)).toEqual({ ok: false, code: "DUPLICATE_ID" });
    expect(priceFuel(duplicates, -1)).toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(priceFuel([...duplicates, leg("x", { temperatureC: 61 })], 1))
      .toEqual({ ok: false, code: "INVALID_INPUT" });
    for (const bad of [null, {}, leg("x", { distanceKm: 0 }), leg("x", { loadKg: 1.5 }),
      leg("x", { terrain: "bogus" as FuelLeg["terrain"] })]) {
      expect(priceFuel([bad] as FuelLeg[], 1)).toEqual({ ok: false, code: "INVALID_INPUT" });
    }
    expect(priceFuel(new Array(1), 0)).toEqual({ ok: false, code: "INVALID_INPUT" });
  });

  it("enforces inclusive cost and unit limits independently", () => {
    const maxCost = leg("a", { distanceKm: 10_000, loadKg: 9900 });
    expect(priceFuel([maxCost], 10_000)).toMatchObject({ ok: true, value: { totalCostCents: 1_000_000_000 } });
    expect(priceFuel([maxCost, leg("b")], 10_000)).toEqual({ ok: false, code: "LIMIT_EXCEEDED" });
    const largest = (id: string) => leg(id, { distanceKm: 10_000, loadKg: 10_000,
      terrain: "mountains", temperatureC: -80 });
    const many = Array.from({ length: 1650 }, (_, i) => largest(String(i)));
    expect(priceFuel(many, 0)).toMatchObject({ ok: true, value: { totalUnits: 999_900_000 } });
    expect(priceFuel([...many, largest("extra")], 0)).toEqual({ ok: false, code: "LIMIT_EXCEEDED" });
  });

  it("rejects arrays masquerading as legs without masking unexpected errors", () => {
    const arrayLeg = Object.assign([], leg("x"));
    expect(priceFuel([leg("a"), leg("a"), arrayLeg], 1))
      .toEqual({ ok: false, code: "INVALID_INPUT" });
    const broken = { ...leg("x"), get loadKg(): number { throw new Error("broken"); } };
    expect(() => priceFuel([broken], 1)).toThrow("broken");
  });
});
