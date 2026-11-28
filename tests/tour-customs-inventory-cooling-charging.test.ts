import { describe, expect, it } from "vitest";
import { assessCustoms } from "../src/tour/customs";
import { allocateInventory } from "../src/tour/inventory";
import { monitorCooling } from "../src/tour/cooling";
import { simulateBattery } from "../src/tour/charging";
import type { BatteryLeg, CustomsParcel, StockLot, StockOrder, TemperatureSample } from "../src/tour/types";

describe("customs", () => {
  const parcel = (id: string, extra: Partial<CustomsParcel> = {}): CustomsParcel =>
    ({ id, zone: "international", category: "gift", valueCents: 5000, weightGrams: 1, ...extra });

  it("calculates exemptions, per-parcel rounding and strict inspection thresholds", () => {
    const parcels = [
      parcel("gift"),
      parcel("gift2", { valueCents: 5001 }),
      parcel("food", { zone: "domestic", category: "food", valueCents: 1, weightGrams: 10001 }),
      parcel("toy", { zone: "regional", category: "toy", valueCents: 20000, weightGrams: 10000 }),
      parcel("inspection", { valueCents: 20001 }),
    ];
    parcels.forEach(Object.freeze);
    Object.freeze(parcels);
    expect(assessCustoms(parcels)).toEqual({ ok: true, value: {
      lines: [
        { id: "gift", dutyCents: 0, inspection: false },
        { id: "gift2", dutyCents: 601, inspection: false },
        { id: "food", dutyCents: 1, inspection: true },
        { id: "toy", dutyCents: 1200, inspection: false },
        { id: "inspection", dutyCents: 2401, inspection: true },
      ], totalDutyCents: 4203,
    } });
  });

  it("enforces the inclusive total limit after input and duplicate errors", () => {
    const parcels = Array.from({ length: 66 }, (_, i) =>
      parcel(String(i), { category: "food", valueCents: 1_000_000 }));
    parcels.push(parcel("last", { category: "food", valueCents: 666_666 }));
    expect(assessCustoms(parcels)).toMatchObject({ ok: true, value: { totalDutyCents: 10_000_000 } });
    const overflow = [...parcels, parcel("extra", { category: "toy", valueCents: 1 })];
    expect(assessCustoms(overflow)).toEqual({ ok: false, code: "LIMIT_EXCEEDED" });
    expect(assessCustoms([...overflow, parcel("extra")])).toEqual({ ok: false, code: "DUPLICATE_ID" });
    expect(assessCustoms([...overflow, parcel("extra"), parcel("bad", { weightGrams: 0 })]))
      .toEqual({ ok: false, code: "INVALID_INPUT" });
  });

  it("rejects malformed runtime input and permits empty lists", () => {
    expect(assessCustoms([])).toEqual({ ok: true, value: { lines: [], totalDutyCents: 0 } });
    expect(assessCustoms(null as never)).toEqual({ ok: false, code: "INVALID_INPUT" });
    for (const invalid of [null, {}, parcel(" bad"), parcel("a", { zone: "other" as never }),
      parcel("a", { category: "other" as never }), parcel("a", { valueCents: NaN }),
      parcel("a", { weightGrams: 1.5 })]) {
      expect(assessCustoms([invalid] as never)).toEqual({ ok: false, code: "INVALID_INPUT" });
    }
    expect(assessCustoms(Array(1) as CustomsParcel[])).toEqual({ ok: false, code: "INVALID_INPUT" });
  });
});

describe("inventory", () => {
  it("allocates by priority, expiry and id while preserving all lots and inputs", () => {
    const lots: StockLot[] = [
      { id: "permanent", sku: "S", quantity: 3, expiresDay: null },
      { id: "expired", sku: "S", quantity: 8, expiresDay: 4 },
      { id: "b", sku: "S", quantity: 2, expiresDay: 5 },
      { id: "a", sku: "S", quantity: 1, expiresDay: 5 },
      { id: "empty", sku: "other", quantity: 0, expiresDay: 10 },
    ];
    const orders: StockOrder[] = [
      { id: "z", sku: "S", quantity: 5, priority: 1 },
      { id: "b", sku: "S", quantity: 2, priority: 2 },
      { id: "a", sku: "S", quantity: 2, priority: 2 },
      { id: "other", sku: "other", quantity: 1, priority: -1 },
    ];
    lots.forEach(Object.freeze); orders.forEach(Object.freeze);
    Object.freeze(lots); Object.freeze(orders);
    expect(allocateInventory(lots, orders, 5)).toEqual({ ok: true, value: {
      allocations: [
        { orderId: "a", lotId: "a", quantity: 1 },
        { orderId: "a", lotId: "b", quantity: 1 },
        { orderId: "b", lotId: "b", quantity: 1 },
        { orderId: "b", lotId: "permanent", quantity: 1 },
        { orderId: "z", lotId: "permanent", quantity: 2 },
      ],
      shortages: [{ orderId: "z", quantity: 3 }, { orderId: "other", quantity: 1 }],
      remaining: [
        { lotId: "permanent", quantity: 0 }, { lotId: "expired", quantity: 8 },
        { lotId: "b", quantity: 0 }, { lotId: "a", quantity: 0 }, { lotId: "empty", quantity: 0 },
      ],
    } });
  });

  it("validates both arrays before detecting duplicates, separately", () => {
    const lot: StockLot = { id: "same", sku: "x", quantity: 1, expiresDay: null };
    const order: StockOrder = { id: "same", sku: "x", quantity: 1, priority: 0 };
    expect(allocateInventory([lot], [order], 0)).toMatchObject({ ok: true });
    expect(allocateInventory([lot, lot], [order], 0)).toEqual({ ok: false, code: "DUPLICATE_ID" });
    expect(allocateInventory([lot], [order, order], 0)).toEqual({ ok: false, code: "DUPLICATE_ID" });
    expect(allocateInventory([lot, lot], [{ ...order, sku: " x" }], 0))
      .toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(allocateInventory([lot], [order, order, { ...order, priority: Infinity }], 0))
      .toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(allocateInventory([{ ...lot, expiresDay: undefined } as never], [], 0))
      .toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(allocateInventory([], [], -1)).toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(allocateInventory([], [], 100_000)).toEqual({ ok: true, value: { allocations: [], shortages: [], remaining: [] } });
  });
});

describe("cooling", () => {
  it("sorts ties by id, treats endpoints as in-range and resets consecutive alerts", () => {
    const samples: TemperatureSample[] = [
      { id: "d", minute: 2, temperatureC: 4 }, { id: "b", minute: 1, temperatureC: -1 },
      { id: "a", minute: 1, temperatureC: 5 }, { id: "c", minute: 2, temperatureC: 0 },
      { id: "e", minute: 3, temperatureC: 5 }, { id: "f", minute: 4, temperatureC: -1 },
    ];
    samples.forEach(Object.freeze); Object.freeze(samples);
    expect(monitorCooling(samples, 0, 4, 2)).toEqual({ ok: true, value: {
      samples: [
        { id: "a", outside: true, consecutive: 1, alert: false },
        { id: "b", outside: true, consecutive: 2, alert: true },
        { id: "c", outside: false, consecutive: 0, alert: false },
        { id: "d", outside: false, consecutive: 0, alert: false },
        { id: "e", outside: true, consecutive: 1, alert: false },
        { id: "f", outside: true, consecutive: 2, alert: true },
      ], firstAlertId: "b",
    } });
  });

  it("validates input before duplicates and handles empty data", () => {
    const sample = { id: "a", minute: 0, temperatureC: -80 };
    expect(monitorCooling([sample, sample], -80, 60, 1)).toEqual({ ok: false, code: "DUPLICATE_ID" });
    expect(monitorCooling([sample, sample, { ...sample, minute: 0.1 }], -80, 60, 1))
      .toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(monitorCooling([sample], 1, 0, 1)).toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(monitorCooling([sample], -80, 60, 0)).toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(monitorCooling(Array(1) as TemperatureSample[], -80, 60, 1))
      .toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(monitorCooling([], -80, 60, 1000)).toEqual({ ok: true, value: { samples: [], firstAlertId: null } });
  });
});

describe("charging", () => {
  it("caps recharge, accepts exact consumption and stops before an infeasible leg", () => {
    const legs: BatteryLeg[] = [
      { id: "a", consumption: 2, chargeAfter: 100 },
      { id: "b", consumption: 10, chargeAfter: 0 },
      { id: "stop", consumption: 1, chargeAfter: 10 },
      { id: "later", consumption: 0, chargeAfter: 1 },
    ];
    legs.forEach(Object.freeze); Object.freeze(legs);
    expect(simulateBattery(legs, 10, 5)).toEqual({ ok: true, value: {
      completed: [{ id: "a", before: 5, after: 10 }, { id: "b", before: 10, after: 0 }],
      stoppedAt: "stop", finalCharge: 0,
    } });
    expect(simulateBattery([{ id: "zero", consumption: 0, chargeAfter: 1 }], 0, 0))
      .toEqual({ ok: true, value: { completed: [{ id: "zero", before: 0, after: 0 }], stoppedAt: null, finalCharge: 0 } });
    expect(simulateBattery([], 10, 3)).toEqual({ ok: true, value: { completed: [], stoppedAt: null, finalCharge: 3 } });
  });

  it("validates even legs after an inevitable stop before checking duplicates", () => {
    const leg = { id: "a", consumption: 1, chargeAfter: 0 };
    expect(simulateBattery([leg, leg], 0, 0)).toEqual({ ok: false, code: "DUPLICATE_ID" });
    expect(simulateBattery([leg, leg, { ...leg, chargeAfter: -1 }], 0, 0))
      .toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(simulateBattery([leg], 1, 2)).toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(simulateBattery([leg], Number.MAX_SAFE_INTEGER + 1, 0)).toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(simulateBattery(Array(1) as BatteryLeg[], 1, 0)).toEqual({ ok: false, code: "INVALID_INPUT" });
  });
});
