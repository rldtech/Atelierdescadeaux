import { describe, expect, it } from "vitest";
import { priceFuel } from "../src/tour/fuel.js";
import { planRoute } from "../src/tour/route.js";
import { assessWeather } from "../src/tour/weather.js";
import { staffShifts } from "../src/tour/staffing.js";
import { processReturns } from "../src/tour/returns.js";
import { assessBeacons } from "../src/tour/beacons.js";
import { allocateRations } from "../src/tour/rations.js";
import { simulateBattery } from "../src/tour/charging.js";

describe("fuel", () => {
  it("rounds each cold and terrain-adjusted leg independently", () => {
    const legs = [
      { id: "a", distanceKm: 1, terrain: "flat" as const, temperatureC: 0, loadKg: 0 },
      { id: "b", distanceKm: 2, terrain: "hills" as const, temperatureC: -1, loadKg: 150 },
    ];
    expect(priceFuel(legs, 20)).toEqual({ ok: true, value: {
      legs: [{ id: "a", units: 1, costCents: 20 }, { id: "b", units: 2, costCents: 40 }],
      totalUnits: 3, totalCostCents: 60,
    } });
    expect(priceFuel([{ ...legs[0]!, distanceKm: 10_000, terrain: "mountains", loadKg: 10_000, temperatureC: -1 }], 100_000))
      .toEqual({ ok: false, code: "LIMIT_EXCEEDED" });
    expect(priceFuel([legs[0]!, legs[0]!, { ...legs[1]!, distanceKm: 0 }], 0))
      .toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(priceFuel([legs[0]!, legs[0]!], 0)).toEqual({ ok: false, code: "DUPLICATE_ID" });
  });
});

describe("route", () => {
  it("uses service start, distance and id tie-breakers without mutating stops", () => {
    const stops = [
      { id: "z", x: 2, y: 0, opensAt: 10, closesAt: 30, serviceMinutes: 1 },
      { id: "b", x: 1, y: 0, opensAt: 10, closesAt: 30, serviceMinutes: 0 },
      { id: "a", x: 1, y: 0, opensAt: 10, closesAt: 30, serviceMinutes: 0 },
      { id: "skip", x: 9, y: 0, opensAt: 0, closesAt: 8, serviceMinutes: 0 },
    ];
    const original = structuredClone(stops);
    expect(planRoute(stops, 0, 0, 0)).toEqual({ ok: true, value: {
      visits: [
        { id: "a", arrival: 1, start: 10, departure: 10 },
        { id: "b", arrival: 10, start: 10, departure: 10 },
        { id: "z", arrival: 11, start: 11, departure: 12 },
      ], skipped: ["skip"], finishAt: 12, distance: 2,
    } });
    expect(stops).toEqual(original);
    expect(planRoute([stops[0]!, stops[0]!, { ...stops[1]!, opensAt: 31 }], 0, 0, 0))
      .toEqual({ ok: false, code: "INVALID_INPUT" });
  });
});

describe("weather", () => {
  it("scores inclusive wind and exclusive cold and visibility thresholds", () => {
    expect(assessWeather([
      { id: "a", windKph: 40, gustKph: 40, visibilityMeters: 1000, temperatureC: -20, freezingRain: false },
      { id: "b", windKph: 80, gustKph: 100, visibilityMeters: 199, temperatureC: -21, freezingRain: true },
    ])).toEqual({ ok: true, value: { forecasts: [
      { id: "a", score: 1, level: "green" }, { id: "b", score: 9, level: "red" },
    ], worst: "red" } });
    expect(assessWeather([])).toEqual({ ok: true, value: { forecasts: [], worst: "green" } });
    expect(assessWeather([{ id: "x", windKph: 5, gustKph: 4, visibilityMeters: 0, temperatureC: 0, freezingRain: false }]))
      .toEqual({ ok: false, code: "INVALID_INPUT" });
  });
});

describe("staffing", () => {
  it("assigns available qualified workers by id, permits adjacency and respects limits", () => {
    const workers = [
      { id: "b", skills: ["lift"], availableFrom: 0, availableUntil: 30, maxMinutes: 30 },
      { id: "a", skills: ["lift"], availableFrom: 0, availableUntil: 30, maxMinutes: 20 },
      { id: "c", skills: [], availableFrom: 0, availableUntil: 30, maxMinutes: 30 },
    ];
    const shifts = [
      { id: "three", skill: "lift", start: 10, end: 20 },
      { id: "two", skill: "lift", start: 0, end: 10 },
      { id: "one", skill: "lift", start: 0, end: 10 },
      { id: "four", skill: "lift", start: 20, end: 30 },
      { id: "five", skill: "missing", start: 20, end: 30 },
    ];
    expect(staffShifts(workers, shifts)).toEqual({ ok: true, value: {
      assigned: [
        { shiftId: "one", workerId: "a" }, { shiftId: "two", workerId: "b" },
        { shiftId: "three", workerId: "a" }, { shiftId: "four", workerId: "b" },
      ], unfilled: ["five"], totals: [
        { workerId: "b", minutes: 20 }, { workerId: "a", minutes: 20 }, { workerId: "c", minutes: 0 },
      ],
    } });
    expect(staffShifts([{ ...workers[0]!, skills: ["lift", "lift"] }], []))
      .toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(staffShifts([workers[0]!, workers[0]!], [{ ...shifts[0]!, end: 10 }]))
      .toEqual({ ok: false, code: "INVALID_INPUT" });
  });
});

describe("returns", () => {
  it("uses refusal priority and does not consume stock on rejection", () => {
    const items = [{ id: "sale", quantity: 2, unitCents: 50, refundable: true },
      { id: "final", quantity: 1, unitCents: 100, refundable: false }];
    const requests = [
      { id: "unknown", itemId: "missing", quantity: 1, daysAfterPurchase: 31 },
      { id: "final", itemId: "final", quantity: 2, daysAfterPurchase: 31 },
      { id: "expired", itemId: "sale", quantity: 2, daysAfterPurchase: 31 },
      { id: "accepted", itemId: "sale", quantity: 2, daysAfterPurchase: 30 },
      { id: "quantity", itemId: "sale", quantity: 1, daysAfterPurchase: 0 },
    ];
    expect(processReturns(items, requests)).toEqual({ ok: true, value: { decisions: [
      { id: "unknown", accepted: false, refundCents: 0, reason: "unknown" },
      { id: "final", accepted: false, refundCents: 0, reason: "final-sale" },
      { id: "expired", accepted: false, refundCents: 0, reason: "expired" },
      { id: "accepted", accepted: true, refundCents: 100, reason: "accepted" },
      { id: "quantity", accepted: false, refundCents: 0, reason: "quantity" },
    ], totalCents: 100 } });
    const expensive = [{ id: "x", quantity: 1000, unitCents: 1_000_000, refundable: true },
      { id: "y", quantity: 1, unitCents: 1, refundable: true }];
    expect(processReturns(expensive, [
      { id: "x", itemId: "x", quantity: 1000, daysAfterPurchase: 0 },
      { id: "y", itemId: "y", quantity: 1, daysAfterPurchase: 0 },
    ])).toEqual({ ok: false, code: "LIMIT_EXCEEDED" });
  });
});

describe("beacons", () => {
  it("selects latest readings by id and prioritizes staleness", () => {
    const readings = [
      { id: "z", beacon: "b", minute: 10, signal: 80 },
      { id: "a", beacon: "b", minute: 10, signal: 10 },
      { id: "c", beacon: "a", minute: 11, signal: 9 },
      { id: "d", beacon: "c", minute: 12, signal: 10 },
    ];
    expect(assessBeacons(readings, 12, 1, 10)).toEqual({ ok: true, value: { beacons: [
      { beacon: "a", latestId: "c", age: 1, status: "weak" },
      { beacon: "b", latestId: "a", age: 2, status: "stale" },
      { beacon: "c", latestId: "d", age: 0, status: "ok" },
    ] } });
    expect(assessBeacons([readings[0]!, readings[0]!, { ...readings[1]!, minute: 13 }], 12, 1, 10))
      .toEqual({ ok: false, code: "INVALID_INPUT" });
  });
});

describe("rations", () => {
  it("orders by priority and id, allows partial fulfillment, and preserves rejected stock", () => {
    const requests = [
      { id: "b", quantity: 6, minimum: 4, priority: 1 },
      { id: "a", quantity: 4, minimum: 4, priority: 1 },
      { id: "c", quantity: 5, minimum: 2, priority: 0 },
    ];
    expect(allocateRations(requests, 7)).toEqual({ ok: true, value: {
      fulfilled: [{ id: "a", quantity: 4 }, { id: "c", quantity: 3 }], rejected: ["b"], remaining: 0,
    } });
    expect(requests.map((request) => request.id)).toEqual(["b", "a", "c"]);
    expect(allocateRations([{ ...requests[0]!, minimum: 7 }], 7)).toEqual({ ok: false, code: "INVALID_INPUT" });
  });
});

describe("charging", () => {
  it("caps recharge and stops before an unaffordable leg", () => {
    const legs = [{ id: "a", consumption: 2, chargeAfter: 10 },
      { id: "b", consumption: 6, chargeAfter: 0 }, { id: "c", consumption: 0, chargeAfter: 0 }];
    expect(simulateBattery(legs, 5, 5)).toEqual({ ok: true, value: {
      completed: [{ id: "a", before: 5, after: 5 }], stoppedAt: "b", finalCharge: 5,
    } });
    expect(simulateBattery([legs[0]!, legs[0]!, { ...legs[2]!, consumption: -1 }], 5, 5))
      .toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(simulateBattery([], 0, 0)).toEqual({ ok: true, value: { completed: [], stoppedAt: null, finalCharge: 0 } });
  });
});
