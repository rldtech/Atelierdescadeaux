import { describe, expect, it } from "vitest";
import {
  assessCustoms, planSlots, assignPermits, reserveRest, priceFuel, allocateInventory,
  planRoute, makeInvoice, monitorCooling, applyVouchers, simulateBattery, inspectMaintenance,
} from "../src/tour";

describe("tour E-M", () => {
  it("calculates customs per parcel with exemptions and strict inspection thresholds", () => {
    expect(assessCustoms([
      { id: "gift", zone: "international", category: "gift", valueCents: 5000, weightGrams: 1 },
      { id: "food", zone: "international", category: "food", valueCents: 20001, weightGrams: 10000 },
      { id: "toy", zone: "domestic", category: "toy", valueCents: 1, weightGrams: 1 },
    ])).toEqual({ ok: true, value: { lines: [
      { id: "gift", dutyCents: 0, inspection: false },
      { id: "food", dutyCents: 3001, inspection: true },
      { id: "toy", dutyCents: 1, inspection: false },
    ], totalDutyCents: 3002 } });
  });

  it("assigns UTC slots by earliest start and id, consuming capacity but allowing overlap", () => {
    expect(planSlots([
      { id: "b", day: 1, startMinute: 60, endMinute: 180, offsetMinutes: 60, capacity: 1 },
      { id: "a", day: 1, startMinute: 0, endMinute: 120, offsetMinutes: 0, capacity: 2 },
    ], [
      { id: "1", earliestUtc: 1440, latestUtc: 1500, durationMinutes: 60 },
      { id: "2", earliestUtc: 1440, latestUtc: 1500, durationMinutes: 60 },
      { id: "3", earliestUtc: 1440, latestUtc: 1500, durationMinutes: 60 },
      { id: "4", earliestUtc: 1440, latestUtc: 1500, durationMinutes: 60 },
    ])).toEqual({ ok: true, value: { assignments: [
      { requestId: "1", windowId: "a", startUtc: 1440 },
      { requestId: "2", windowId: "a", startUtc: 1440 },
      { requestId: "3", windowId: "b", startUtc: 1440 },
    ], unassigned: ["4"] } });
  });

  it("uses the earliest-expiring permit with inclusive dates and independent id namespaces", () => {
    expect(assignPermits([
      { id: "a", zone: "X", beginsDay: 1, endsDay: 3, entries: 1 },
      { id: "b", zone: "X", beginsDay: 1, endsDay: 2, entries: 1 },
    ], [
      { id: "a", zone: "X", day: 2 }, { id: "b", zone: "X", day: 3 }, { id: "c", zone: "X", day: 3 },
    ])).toEqual({ ok: true, value: {
      crossings: [{ crossingId: "a", permitId: "b" }, { crossingId: "b", permitId: "a" }],
      rejected: ["c"], remaining: [{ permitId: "a", entries: 0 }, { permitId: "b", entries: 0 }],
    } });
  });

  it("checks peak occupancy across partial overlaps and accepts adjacent stays", () => {
    expect(reserveRest([{ id: "s", capacity: 4, opensAt: 0, closesAt: 20 }], [
      { id: "a", start: 0, end: 5, partySize: 2, priority: 3 },
      { id: "b", start: 5, end: 10, partySize: 2, priority: 2 },
      { id: "c", start: 0, end: 10, partySize: 2, priority: 1 },
      { id: "d", start: 4, end: 6, partySize: 1, priority: 0 },
    ])).toEqual({ ok: true, value: { reservations: [
      { requestId: "a", stationId: "s" }, { requestId: "b", stationId: "s" }, { requestId: "c", stationId: "s" },
    ], rejected: ["d"] } });
  });

  it("rounds fuel per leg and enforces the inclusive total limit", () => {
    expect(priceFuel([
      { id: "a", distanceKm: 1, loadKg: 0, terrain: "flat", temperatureC: 0 },
      { id: "b", distanceKm: 1, loadKg: 0, terrain: "mountains", temperatureC: -1 },
    ], 7)).toEqual({ ok: true, value: { legs: [
      { id: "a", units: 1, costCents: 7 }, { id: "b", units: 1, costCents: 7 },
    ], totalUnits: 2, totalCostCents: 14 } });
    expect(priceFuel([{ id: "x", distanceKm: 10000, loadKg: 10000, terrain: "mountains", temperatureC: -1 }], 100000))
      .toEqual({ ok: false, code: "LIMIT_EXCEEDED" });
  });

  it("allocates by priority and expiry, preserving expired and empty lots", () => {
    expect(allocateInventory([
      { id: "z", sku: "s", quantity: 3, expiresDay: null },
      { id: "b", sku: "s", quantity: 2, expiresDay: 10 },
      { id: "a", sku: "s", quantity: 1, expiresDay: 10 },
      { id: "old", sku: "s", quantity: 5, expiresDay: 9 },
    ], [
      { id: "lo", sku: "s", quantity: 4, priority: 0 },
      { id: "hi", sku: "s", quantity: 2, priority: 1 },
    ], 10)).toEqual({ ok: true, value: { allocations: [
      { orderId: "hi", lotId: "a", quantity: 1 }, { orderId: "hi", lotId: "b", quantity: 1 },
      { orderId: "lo", lotId: "b", quantity: 1 }, { orderId: "lo", lotId: "z", quantity: 3 },
    ], shortages: [], remaining: [
      { lotId: "z", quantity: 0 }, { lotId: "b", quantity: 0 }, { lotId: "a", quantity: 0 }, { lotId: "old", quantity: 5 },
    ] } });
    expect(allocateInventory([], [{ id: "o", sku: "s", quantity: 2, priority: 0 }], 0))
      .toEqual({ ok: true, value: { allocations: [], shortages: [{ orderId: "o", quantity: 2 }], remaining: [] } });
  });

  it("selects feasible route stops by start time, distance then id", () => {
    expect(planRoute([
      { id: "b", x: 2, y: 0, opensAt: 10, closesAt: 20, serviceMinutes: 1 },
      { id: "a", x: 1, y: 0, opensAt: 10, closesAt: 20, serviceMinutes: 1 },
      { id: "skipped", x: 100, y: 0, opensAt: 0, closesAt: 2, serviceMinutes: 0 },
    ], 0, 0, 0)).toEqual({ ok: true, value: { visits: [
      { id: "a", arrival: 1, start: 10, departure: 11 },
      { id: "b", arrival: 12, start: 12, departure: 13 },
    ], skipped: ["skipped"], finishAt: 13, distance: 2 } });
  });

  it("rounds discounts and taxes half-up on each invoice line", () => {
    expect(makeInvoice([
      { id: "a", quantity: 1, unitCents: 5, discountPercent: 10, taxPercent: 50 },
      { id: "b", quantity: 1, unitCents: 1, discountPercent: 0, taxPercent: 50 },
    ])).toEqual({ ok: true, value: { lines: [
      { id: "a", netCents: 4, taxCents: 2, totalCents: 6 },
      { id: "b", netCents: 1, taxCents: 1, totalCents: 2 },
    ], netCents: 5, taxCents: 3, totalCents: 8 } });
    expect(makeInvoice([{ id: "x", quantity: 1000, unitCents: 1_000_000, discountPercent: 0, taxPercent: 1 }]))
      .toEqual({ ok: false, code: "LIMIT_EXCEEDED" });
  });

  it("orders cooling readings, resets on inclusive bounds and records the first alert", () => {
    expect(monitorCooling([
      { id: "z", minute: 2, temperatureC: 2 }, { id: "b", minute: 1, temperatureC: 9 },
      { id: "a", minute: 1, temperatureC: 0 }, { id: "c", minute: 3, temperatureC: 9 },
    ], 2, 8, 2)).toEqual({ ok: true, value: { samples: [
      { id: "a", outside: true, consecutive: 1, alert: false },
      { id: "b", outside: true, consecutive: 2, alert: true },
      { id: "z", outside: false, consecutive: 0, alert: false },
      { id: "c", outside: true, consecutive: 1, alert: false },
    ], firstAlertId: "b" } });
  });

  it("uses only positive voucher discounts and resolves ties by id", () => {
    expect(applyVouchers([
      { id: "b", percent: 50, limitCents: 10, startsDay: 1, endsDay: 2, uses: 1 },
      { id: "a", percent: 50, limitCents: 10, startsDay: 1, endsDay: 2, uses: 1 },
    ], [
      { id: "zero", day: 1, amountCents: 1 }, { id: "one", day: 2, amountCents: 30 },
      { id: "two", day: 2, amountCents: 30 }, { id: "three", day: 2, amountCents: 30 },
    ])).toEqual({ ok: true, value: { orders: [
      { id: "zero", voucherId: null, discountCents: 0 }, { id: "one", voucherId: "a", discountCents: 10 },
      { id: "two", voucherId: "b", discountCents: 10 }, { id: "three", voucherId: null, discountCents: 0 },
    ], totalDiscountCents: 20, remaining: [{ id: "b", uses: 0 }, { id: "a", uses: 0 }] } });
  });

  it("caps recharging and stops before an unaffordable leg", () => {
    expect(simulateBattery([
      { id: "a", consumption: 2, chargeAfter: 20 }, { id: "b", consumption: 10, chargeAfter: 0 },
      { id: "c", consumption: 1, chargeAfter: 10 },
    ], 10, 5)).toEqual({ ok: true, value: { completed: [
      { id: "a", before: 5, after: 10 }, { id: "b", before: 10, after: 0 },
    ], stoppedAt: "c", finalCharge: 0 } });
  });

  it("distinguishes due and overdue mandatory maintenance at strict boundaries", () => {
    expect(inspectMaintenance([
      { id: "ok", intervalKm: 10, sinceServiceKm: 10, mandatory: true },
      { id: "over", intervalKm: 10, sinceServiceKm: 11, mandatory: false },
    ], 0)).toEqual({ ok: true, value: { parts: [
      { id: "ok", remainingKm: 0, status: "ok" }, { id: "over", remainingKm: 0, status: "overdue" },
    ], departureAllowed: true } });
    expect(inspectMaintenance([{ id: "due", intervalKm: 10, sinceServiceKm: 5, mandatory: true }], 6))
      .toEqual({ ok: true, value: { parts: [{ id: "due", remainingKm: 5, status: "due" }], departureAllowed: false } });
  });

  it("validates all input before reporting duplicate ids, including after an early stop", () => {
    const duplicated = [{ id: "x", consumption: 1, chargeAfter: 0 }, { id: "x", consumption: 0, chargeAfter: 0 }];
    expect(simulateBattery([...duplicated, null] as never, 0, 0)).toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(simulateBattery(duplicated, 0, 0)).toEqual({ ok: false, code: "DUPLICATE_ID" });
    expect(planSlots([{ id: "x", day: 0, startMinute: 0, endMinute: 1, offsetMinutes: 0, capacity: 1 },
      { id: "x", day: 0, startMinute: 0, endMinute: 1, offsetMinutes: 0, capacity: 1 }], [null] as never))
      .toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(assessCustoms(Array(1) as never)).toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(inspectMaintenance([{ id: " bad", intervalKm: 1, sinceServiceKm: 0, mandatory: true }], 0))
      .toEqual({ ok: false, code: "INVALID_INPUT" });
  });

  it("does not mutate inputs while sorting or tracking state", () => {
    const lots = Object.freeze([Object.freeze({ id: "b", sku: "s", quantity: 2, expiresDay: 3 })]);
    const orders = Object.freeze([Object.freeze({ id: "o", sku: "s", quantity: 1, priority: 0 })]);
    expect(allocateInventory(lots as never, orders as never, 0).ok).toBe(true);
    const requests = Object.freeze([Object.freeze({ id: "r", start: 0, end: 1, partySize: 1, priority: 0 })]);
    const stations = Object.freeze([Object.freeze({ id: "s", capacity: 1, opensAt: 0, closesAt: 1 })]);
    expect(reserveRest(stations as never, requests as never).ok).toBe(true);
  });

  it("checks runtime types and duplicate precedence in every workshop", () => {
    const calls: { run: (items: never) => { ok: boolean }; item: object }[] = [
      { run: items => assessCustoms(items), item: { id: "x", zone: "domestic", category: "gift", valueCents: 0, weightGrams: 1 } },
      { run: items => planSlots(items, []), item: { id: "x", day: 0, startMinute: 0, endMinute: 1, offsetMinutes: 0, capacity: 1 } },
      { run: items => assignPermits(items, []), item: { id: "x", zone: "z", beginsDay: 0, endsDay: 0, entries: 1 } },
      { run: items => reserveRest(items, []), item: { id: "x", capacity: 1, opensAt: 0, closesAt: 1 } },
      { run: items => priceFuel(items, 1), item: { id: "x", distanceKm: 1, loadKg: 0, terrain: "flat", temperatureC: 0 } },
      { run: items => allocateInventory(items, [], 0), item: { id: "x", sku: "s", quantity: 0, expiresDay: null } },
      { run: items => planRoute(items, 0, 0, 0), item: { id: "x", x: 0, y: 0, opensAt: 0, closesAt: 0, serviceMinutes: 0 } },
      { run: items => makeInvoice(items), item: { id: "x", quantity: 1, unitCents: 0, discountPercent: 0, taxPercent: 0 } },
      { run: items => monitorCooling(items, 0, 0, 1), item: { id: "x", minute: 0, temperatureC: 0 } },
      { run: items => applyVouchers(items, []), item: { id: "x", percent: 0, limitCents: 0, startsDay: 0, endsDay: 0, uses: 0 } },
      { run: items => simulateBattery(items, 0, 0), item: { id: "x", consumption: 0, chargeAfter: 0 } },
      { run: items => inspectMaintenance(items, 0), item: { id: "x", intervalKm: 1, sinceServiceKm: 0, mandatory: false } },
    ];
    for (const { run, item } of calls) {
      expect(run(null as never)).toEqual({ ok: false, code: "INVALID_INPUT" });
      expect(run([item, item] as never)).toEqual({ ok: false, code: "DUPLICATE_ID" });
      expect(run([item, item, { ...item, id: "" }] as never)).toEqual({ ok: false, code: "INVALID_INPUT" });
      expect(run([item, undefined] as never)).toEqual({ ok: false, code: "INVALID_INPUT" });
    }
    expect(allocateInventory([], [{ id: "x", sku: " s", quantity: 1, priority: 0 }], 0))
      .toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(monitorCooling([], 0, 0, 0)).toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(planRoute([], 0, Number.NaN, 0)).toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(simulateBattery([], 1, 2)).toEqual({ ok: false, code: "INVALID_INPUT" });
  });

  it("accepts arithmetic limits exactly and rejects totals above them", () => {
    const parcel = (i: number) => ({ id: String(i), zone: "regional" as const, category: "gift" as const, valueCents: 1_000_000, weightGrams: 1 });
    expect(assessCustoms(Array.from({ length: 200 }, (_, i) => parcel(i))).ok).toBe(true);
    expect(assessCustoms(Array.from({ length: 201 }, (_, i) => parcel(i))))
      .toEqual({ ok: false, code: "LIMIT_EXCEEDED" });
    expect(priceFuel([{ id: "x", distanceKm: 10000, loadKg: 900, terrain: "flat", temperatureC: 0 }], 100000).ok).toBe(true);
    expect(makeInvoice([{ id: "x", quantity: 1000, unitCents: 1_000_000, discountPercent: 0, taxPercent: 0 }]).ok).toBe(true);
    const vouchers = [{ id: "v", percent: 100, limitCents: 1_000_000, startsDay: 0, endsDay: 0, uses: 1000 },
      { id: "w", percent: 100, limitCents: 1_000_000, startsDay: 0, endsDay: 0, uses: 1 }];
    const orders = Array.from({ length: 1001 }, (_, i) => ({ id: String(i), amountCents: 1_000_000, day: 0 }));
    expect(applyVouchers(vouchers, orders.slice(0, 1000)).ok).toBe(true);
    expect(applyVouchers(vouchers, orders)).toEqual({ ok: false, code: "LIMIT_EXCEEDED" });
  });
});
