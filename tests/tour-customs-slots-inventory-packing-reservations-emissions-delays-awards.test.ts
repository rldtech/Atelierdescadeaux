import { describe, expect, it } from "vitest";
import { assessCustoms } from "../src/tour/customs";
import { planSlots } from "../src/tour/slots";
import { allocateInventory } from "../src/tour/inventory";
import { packGifts } from "../src/tour/packing";
import { reserveRest } from "../src/tour/reservations";
import { calculateEmissions } from "../src/tour/emissions";
import { calculateDelays } from "../src/tour/delays";
import { rankAwards } from "../src/tour/awards";

describe("customs", () => {
  it("calculates exemptions, rounding and strict inspection thresholds", () => {
    const parcels = [
      { id: "g", zone: "international" as const, category: "gift" as const, valueCents: 5000, weightGrams: 1 },
      { id: "f", zone: "regional" as const, category: "food" as const, valueCents: 101, weightGrams: 10001 },
      { id: "t", zone: "international" as const, category: "toy" as const, valueCents: 20001, weightGrams: 1 },
    ];
    expect(assessCustoms(Object.freeze(parcels) as typeof parcels)).toEqual({ ok: true, value: {
      lines: [{ id: "g", dutyCents: 0, inspection: false }, { id: "f", dutyCents: 9, inspection: true },
        { id: "t", dutyCents: 2601, inspection: true }], totalDutyCents: 2610,
    } });
    expect(assessCustoms(Array.from({ length: 67 }, (_, i) =>
      ({ id: String(i), zone: "international", category: "food", valueCents: 1_000_000, weightGrams: 1 })))).toEqual({ ok: false, code: "LIMIT_EXCEEDED" });
  });
  it("validates all entries before duplicate and arithmetic checks", () => {
    const item = { id: "a", zone: "international" as const, category: "food" as const, valueCents: 1_000_000, weightGrams: 1 };
    expect(assessCustoms([item, item, { ...item, id: " " }])).toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(assessCustoms([item, item])).toEqual({ ok: false, code: "DUPLICATE_ID" });
    expect(assessCustoms(Array(1))).toEqual({ ok: false, code: "INVALID_INPUT" });
  });
});

describe("slots", () => {
  it("chooses earliest UTC then lexical id, counts capacity, and permits overlapping assignments", () => {
    const windows = [
      { id: "z", day: 1, startMinute: 60, endMinute: 120, offsetMinutes: 60, capacity: 1 },
      { id: "a", day: 1, startMinute: 0, endMinute: 60, offsetMinutes: 0, capacity: 2 },
    ];
    const requests = ["x", "y", "z", "w"].map(id => ({ id, earliestUtc: 1440, latestUtc: 1500, durationMinutes: 60 }));
    expect(planSlots(windows, requests)).toEqual({ ok: true, value: {
      assignments: [{ requestId: "x", windowId: "a", startUtc: 1440 }, { requestId: "y", windowId: "a", startUtc: 1440 },
        { requestId: "z", windowId: "z", startUtc: 1440 }], unassigned: ["w"],
    } });
    expect(windows[1]?.capacity).toBe(2);
    expect(planSlots([windows[0]!, windows[0]!], [...requests, { ...requests[0]!, durationMinutes: 0 }])).toEqual({ ok: false, code: "INVALID_INPUT" });
  });
});

describe("inventory", () => {
  it("allocates by priority and expiry, preserves expired stock and original input", () => {
    const lots = [
      { id: "n", sku: "s", quantity: 3, expiresDay: null },
      { id: "e", sku: "s", quantity: 9, expiresDay: 4 },
      { id: "b", sku: "s", quantity: 2, expiresDay: 5 },
      { id: "a", sku: "s", quantity: 1, expiresDay: 5 },
    ];
    const orders = [{ id: "low", sku: "s", quantity: 3, priority: 0 }, { id: "high", sku: "s", quantity: 4, priority: 1 }];
    expect(allocateInventory(lots, orders, 5)).toEqual({ ok: true, value: {
      allocations: [{ orderId: "high", lotId: "a", quantity: 1 }, { orderId: "high", lotId: "b", quantity: 2 },
        { orderId: "high", lotId: "n", quantity: 1 }, { orderId: "low", lotId: "n", quantity: 2 }],
      shortages: [{ orderId: "low", quantity: 1 }],
      remaining: [{ lotId: "n", quantity: 0 }, { lotId: "e", quantity: 9 }, { lotId: "b", quantity: 0 }, { lotId: "a", quantity: 0 }],
    } });
    expect(lots[0]?.quantity).toBe(3);
    expect(allocateInventory([lots[0]!, lots[0]!], [{ ...orders[0]!, sku: "" }], 5)).toEqual({ ok: false, code: "INVALID_INPUT" });
  });
});

describe("packing", () => {
  it("sorts gifts and selects the smallest fitting box using both capacities", () => {
    const gifts = [{ id: "b", weightGrams: 4, volumeCm3: 2, priority: 1 }, { id: "a", weightGrams: 2, volumeCm3: 4, priority: 1 },
      { id: "c", weightGrams: 2, volumeCm3: 4, priority: 0 }];
    const boxes = [{ id: "z", maxWeightGrams: 10, maxVolumeCm3: 4 }, { id: "a", maxWeightGrams: 4, maxVolumeCm3: 4 }];
    expect(packGifts(gifts, boxes)).toEqual({ ok: true, value: {
      packed: [{ giftId: "a", boxId: "a" }, { giftId: "b", boxId: "z" }], unpacked: ["c"],
      boxes: [{ id: "z", weightGrams: 4, volumeCm3: 2 }, { id: "a", weightGrams: 2, volumeCm3: 4 }],
    } });
    expect(gifts[0]?.id).toBe("b");
    expect(packGifts([gifts[0]!, gifts[0]!], [{ ...boxes[0]!, maxVolumeCm3: -1 }])).toEqual({ ok: false, code: "INVALID_INPUT" });
  });
});

describe("reservations", () => {
  it("checks peak occupancy for partial overlaps and allows adjacent bookings", () => {
    const stations = [{ id: "a", capacity: 3, opensAt: 0, closesAt: 100 }];
    const requests = [
      { id: "first", start: 0, end: 10, partySize: 2, priority: 4 },
      { id: "second", start: 10, end: 20, partySize: 2, priority: 3 },
      { id: "spanning", start: 5, end: 15, partySize: 1, priority: 2 },
      { id: "reject", start: 9, end: 11, partySize: 1, priority: 1 },
      { id: "adjacent", start: 20, end: 30, partySize: 3, priority: 0 },
    ];
    expect(reserveRest(stations, requests)).toEqual({ ok: true, value: {
      reservations: ["first", "second", "spanning", "adjacent"].map(requestId => ({ requestId, stationId: "a" })),
      rejected: ["reject"],
    } });
    expect(reserveRest([stations[0]!, stations[0]!], [{ ...requests[0]!, end: 0 }])).toEqual({ ok: false, code: "INVALID_INPUT" });
  });
});

describe("emissions and delays", () => {
  it("rounds emissions per person and enforces the inclusive gross limit", () => {
    expect(calculateEmissions([{ id: "x", distanceKm: 1, gramsPerKm: 10, passengers: 3 }])).toEqual({ ok: true, value: {
      legs: [{ id: "x", grossGrams: 10, perPersonGrams: 4 }], grossGrams: 10,
    } });
    const max = { id: "a", distanceKm: 10_000, gramsPerKm: 100_000, passengers: 1 };
    expect(calculateEmissions([max]).ok).toBe(true);
    expect(calculateEmissions([max, { ...max, id: "b", distanceKm: 1 }])).toEqual({ ok: false, code: "LIMIT_EXCEEDED" });
    expect(calculateEmissions([max, max, { ...max, id: "c", passengers: 0 }])).toEqual({ ok: false, code: "INVALID_INPUT" });
  });
  it("measures peaks after recovery and stops at the limit only after recovery", () => {
    expect(calculateDelays([{ id: "a", delayMinutes: 10, recoveredMinutes: 9 }, { id: "b", delayMinutes: 0, recoveredMinutes: 99 }], 5))
      .toEqual({ ok: true, value: { events: [{ id: "a", delayMinutes: 6 }, { id: "b", delayMinutes: 0 }], finalDelayMinutes: 0, peakDelayMinutes: 6 } });
    const events = Array.from({ length: 1000 }, (_, i) => ({ id: String(i), delayMinutes: 1_000_000, recoveredMinutes: 0 }));
    expect(calculateDelays(events, 0).ok).toBe(true);
    expect(calculateDelays([...events, { id: "extra", delayMinutes: 1, recoveredMinutes: 0 }], 0)).toEqual({ ok: false, code: "LIMIT_EXCEEDED" });
    expect(calculateDelays([...events, { id: "extra", delayMinutes: 1, recoveredMinutes: 1 }], 0).ok).toBe(true);
  });
});

describe("awards", () => {
  it("ranks tied scores sequentially and excludes only ineligible entrants", () => {
    const entries = [{ id: "z", points: 10, penalty: 0, eligible: true }, { id: "a", points: 12, penalty: 2, eligible: true },
      { id: "x", points: 99, penalty: 0, eligible: false }, { id: "b", points: 1, penalty: 2, eligible: true }];
    expect(rankAwards(entries, 2)).toEqual({ ok: true, value: {
      winners: [{ id: "a", score: 10, rank: 1 }, { id: "z", score: 10, rank: 2 }], excluded: ["x"],
    } });
    expect(rankAwards(entries, 0)).toEqual({ ok: true, value: { winners: [], excluded: ["x"] } });
    expect(rankAwards([entries[0]!, entries[0]!, { ...entries[0]!, id: "invalid", eligible: 1 } as unknown as typeof entries[number]], 2))
      .toEqual({ ok: false, code: "INVALID_INPUT" });
  });
});

describe("tour input validation", () => {
  it("rejects malformed or sparse arrays and detects duplicates separately per array", () => {
    const window = { id: "same", day: 0, startMinute: 0, endMinute: 1, offsetMinutes: 0, capacity: 1 };
    const request = { id: "same", earliestUtc: 0, latestUtc: 1, durationMinutes: 1 };
    expect(planSlots([window], [request]).ok).toBe(true);
    expect(planSlots([window, window], [request])).toEqual({ ok: false, code: "DUPLICATE_ID" });
    expect(allocateInventory(Array(1), [], 0)).toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(packGifts([], null as never)).toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(reserveRest([], [{ id: "r", start: 0, end: 1, partySize: 1, priority: 1.5 }])).toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(calculateEmissions([null as never])).toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(calculateDelays([{ id: "e", delayMinutes: 1, recoveredMinutes: 0 }, { id: "e", delayMinutes: 0, recoveredMinutes: 0 }], 0))
      .toEqual({ ok: false, code: "DUPLICATE_ID" });
    expect(rankAwards([{ id: " bad", points: 0, penalty: 0, eligible: true }], 1)).toEqual({ ok: false, code: "INVALID_INPUT" });
  });
  it("handles empty inputs and frozen nested values", () => {
    const lot = Object.freeze({ id: "a", sku: "s", quantity: 1, expiresDay: null });
    const order = Object.freeze({ id: "a", sku: "s", quantity: 1, priority: 0 });
    expect(allocateInventory(Object.freeze([lot]) as never, Object.freeze([order]) as never, 0).ok).toBe(true);
    expect(reserveRest([], [])).toEqual({ ok: true, value: { reservations: [], rejected: [] } });
    expect(calculateEmissions([])).toEqual({ ok: true, value: { legs: [], grossGrams: 0 } });
    expect(calculateDelays([], 3)).toEqual({ ok: true, value: { events: [], finalDelayMinutes: 3, peakDelayMinutes: 3 } });
  });
});
