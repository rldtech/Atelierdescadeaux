import { describe, expect, it } from "vitest";
import { assessCustoms } from "../src/tour/customs";
import { planSlots } from "../src/tour/slots";
import { allocateInventory } from "../src/tour/inventory";
import { monitorCooling } from "../src/tour/cooling";
import { simulateBattery } from "../src/tour/charging";
import { assessBeacons } from "../src/tour/beacons";
import { calculateEmissions } from "../src/tour/emissions";
import { calculateDelays } from "../src/tour/delays";

describe("customs", () => {
  it("rounds per parcel, exempts gifts and applies strict inspection thresholds", () => {
    const parcels = [
      { id: "gift", zone: "international", category: "gift", valueCents: 5000, weightGrams: 1 },
      { id: "food", zone: "regional", category: "food", valueCents: 1, weightGrams: 10001 },
      { id: "toy", zone: "international", category: "toy", valueCents: 20001, weightGrams: 1 },
    ] as const;
    expect(assessCustoms(Object.freeze(parcels.map(p => Object.freeze({ ...p }))) as never)).toEqual({
      ok: true, value: { lines: [
        { id: "gift", dutyCents: 0, inspection: false },
        { id: "food", dutyCents: 1, inspection: true },
        { id: "toy", dutyCents: 2601, inspection: true },
      ], totalDutyCents: 2602 },
    });
  });
  it("checks all values before duplicates and enforces the aggregate limit", () => {
    const p = { id: "x", zone: "international", category: "food", valueCents: 1_000_000, weightGrams: 1 } as const;
    expect(assessCustoms([p, p, { ...p, weightGrams: 0 }])).toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(assessCustoms([p, p])).toEqual({ ok: false, code: "DUPLICATE_ID" });
    expect(assessCustoms(Array.from({ length: 67 }, (_, i) => ({ ...p, id: String(i) })))).toEqual({ ok: false, code: "LIMIT_EXCEEDED" });
  });
});

describe("slots", () => {
  it("uses UTC intersections, ties by id and capacity without forbidding overlap", () => {
    const windows = [
      { id: "z", day: 1, startMinute: 60, endMinute: 120, offsetMinutes: 60, capacity: 1 },
      { id: "a", day: 1, startMinute: 0, endMinute: 60, offsetMinutes: 0, capacity: 2 },
    ];
    const requests = ["one", "two", "three", "four"].map(id => ({ id, earliestUtc: 1440, latestUtc: 1500, durationMinutes: 60 }));
    windows.forEach(Object.freeze); requests.forEach(Object.freeze);
    Object.freeze(windows); Object.freeze(requests);
    expect(planSlots(windows, requests)).toEqual({ ok: true, value: { assignments: [
      { requestId: "one", windowId: "a", startUtc: 1440 },
      { requestId: "two", windowId: "a", startUtc: 1440 },
      { requestId: "three", windowId: "z", startUtc: 1440 },
    ], unassigned: ["four"] } });
  });
  it("validates both arrays before checking duplicates and allows matching ids across them", () => {
    const w = { id: "x", day: 0, startMinute: 0, endMinute: 5, offsetMinutes: 0, capacity: 1 };
    const r = { id: "x", earliestUtc: 0, latestUtc: 5, durationMinutes: 5 };
    expect(planSlots([w, w], [{ ...r, durationMinutes: 0 }])).toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(planSlots([w], [r]).ok).toBe(true);
  });
});

describe("inventory", () => {
  it("allocates by priority, expiry and id while retaining expired lots", () => {
    const lots = [
      { id: "z", sku: "s", quantity: 3, expiresDay: null },
      { id: "expired", sku: "s", quantity: 9, expiresDay: 4 },
      { id: "b", sku: "s", quantity: 2, expiresDay: 5 },
      { id: "a", sku: "s", quantity: 1, expiresDay: 5 },
    ];
    const orders = [
      { id: "b", sku: "s", quantity: 4, priority: 1 },
      { id: "a", sku: "s", quantity: 3, priority: 1 },
    ];
    lots.forEach(Object.freeze); orders.forEach(Object.freeze); Object.freeze(lots); Object.freeze(orders);
    expect(allocateInventory(lots, orders, 5)).toEqual({ ok: true, value: {
      allocations: [
        { orderId: "a", lotId: "a", quantity: 1 }, { orderId: "a", lotId: "b", quantity: 2 },
        { orderId: "b", lotId: "z", quantity: 3 },
      ],
      shortages: [{ orderId: "b", quantity: 1 }],
      remaining: [{ lotId: "z", quantity: 0 }, { lotId: "expired", quantity: 9 }, { lotId: "b", quantity: 0 }, { lotId: "a", quantity: 0 }],
    } });
  });
  it("rejects missing expiry and validates orders before reporting duplicate lots", () => {
    const lot = { id: "x", sku: "s", quantity: 1, expiresDay: null };
    expect(allocateInventory([lot, lot], [{ id: "x", sku: " s", quantity: 1, priority: 0 }], 0)).toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(allocateInventory([{ ...lot, expiresDay: undefined } as never], [], 0)).toEqual({ ok: false, code: "INVALID_INPUT" });
  });
});

describe("cooling", () => {
  it("sorts simultaneous readings and resets the consecutive count at inclusive bounds", () => {
    const samples = [
      { id: "c", minute: 2, temperatureC: 5 }, { id: "b", minute: 1, temperatureC: 6 },
      { id: "a", minute: 1, temperatureC: -1 }, { id: "d", minute: 3, temperatureC: 6 },
    ];
    expect(monitorCooling(samples, 0, 5, 2)).toEqual({ ok: true, value: { samples: [
      { id: "a", outside: true, consecutive: 1, alert: false },
      { id: "b", outside: true, consecutive: 2, alert: true },
      { id: "c", outside: false, consecutive: 0, alert: false },
      { id: "d", outside: true, consecutive: 1, alert: false },
    ], firstAlertId: "b" } });
    expect(samples[0]!.id).toBe("c");
  });
});

describe("battery", () => {
  it("caps charge and stops before an unaffordable leg", () => {
    const legs = [{ id: "a", consumption: 2, chargeAfter: 10 }, { id: "b", consumption: 6, chargeAfter: 0 }];
    legs.forEach(Object.freeze); Object.freeze(legs);
    expect(simulateBattery(legs, 5, 3)).toEqual({ ok: true, value: {
      completed: [{ id: "a", before: 3, after: 5 }], stoppedAt: "b", finalCharge: 5,
    } });
    expect(simulateBattery([...legs, { id: "c", consumption: -1, chargeAfter: 0 }], 5, 3)).toEqual({ ok: false, code: "INVALID_INPUT" });
  });
});

describe("beacons", () => {
  it("selects latest readings with lexical ties and stale takes precedence", () => {
    const readings = [
      { id: "z", beacon: "b", minute: 10, signal: 100 },
      { id: "a", beacon: "b", minute: 10, signal: 0 },
      { id: "c", beacon: "a", minute: 9, signal: 0 },
    ];
    expect(assessBeacons(readings, 20, 10, 1)).toEqual({ ok: true, value: { beacons: [
      { beacon: "a", latestId: "c", age: 11, status: "stale" },
      { beacon: "b", latestId: "a", age: 10, status: "weak" },
    ] } });
    expect(assessBeacons([{ ...readings[0]!, minute: 21 }], 20, 10, 0)).toEqual({ ok: false, code: "INVALID_INPUT" });
  });
});

describe("emissions", () => {
  it("rounds per person and sums gross amounts", () => {
    expect(calculateEmissions([{ id: "a", distanceKm: 1, gramsPerKm: 10, passengers: 3 }, { id: "b", distanceKm: 0, gramsPerKm: 3, passengers: 1 }]))
      .toEqual({ ok: true, value: { legs: [{ id: "a", grossGrams: 10, perPersonGrams: 4 }, { id: "b", grossGrams: 0, perPersonGrams: 0 }], grossGrams: 10 } });
  });
  it("honors error precedence and the inclusive gross limit", () => {
    const leg = { id: "x", distanceKm: 10_000, gramsPerKm: 100_000, passengers: 1 };
    expect(calculateEmissions([leg]).ok).toBe(true);
    expect(calculateEmissions([leg, { ...leg, id: "y", distanceKm: 1 }])).toEqual({ ok: false, code: "LIMIT_EXCEEDED" });
    expect(calculateEmissions([leg, leg, { ...leg, id: "z", passengers: 0 }])).toEqual({ ok: false, code: "INVALID_INPUT" });
  });
});

describe("delays", () => {
  it("measures peak only after recovery and never goes negative", () => {
    expect(calculateDelays([{ id: "a", delayMinutes: 10, recoveredMinutes: 8 }, { id: "b", delayMinutes: 0, recoveredMinutes: 20 }], 3))
      .toEqual({ ok: true, value: { events: [{ id: "a", delayMinutes: 5 }, { id: "b", delayMinutes: 0 }], finalDelayMinutes: 0, peakDelayMinutes: 5 } });
  });
  it("enforces the limit after recovery only", () => {
    const events = Array.from({ length: 1000 }, (_, i) => ({ id: String(i), delayMinutes: 1_000_000, recoveredMinutes: 0 }));
    expect(calculateDelays(events, 0).ok).toBe(true);
    expect(calculateDelays([...events, { id: "extra", delayMinutes: 1, recoveredMinutes: 1 }], 0).ok).toBe(true);
    expect(calculateDelays([...events, { id: "extra", delayMinutes: 1, recoveredMinutes: 0 }], 0)).toEqual({ ok: false, code: "LIMIT_EXCEEDED" });
  });
});

describe("runtime validation", () => {
  it("rejects sparse arrays and malformed items in every module", () => {
    const sparse = Array(1);
    expect(assessCustoms(sparse)).toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(planSlots([], sparse)).toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(allocateInventory(sparse, [], 0)).toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(monitorCooling(sparse, 0, 1, 1)).toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(simulateBattery(sparse, 0, 0)).toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(assessBeacons(sparse, 0, 0, 0)).toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(calculateEmissions(sparse)).toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(calculateDelays(sparse, 0)).toEqual({ ok: false, code: "INVALID_INPUT" });
  });
});
