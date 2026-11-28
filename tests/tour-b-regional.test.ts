import { describe, expect, it } from "vitest";
import { reserveRest } from "../src/tour/reservations";
import { staffShifts } from "../src/tour/staffing";
import { assessWeather } from "../src/tour/weather";
import { processReturns } from "../src/tour/returns";
import { planMessages } from "../src/tour/messages";
import { inspectMaintenance } from "../src/tour/maintenance";
import { rankAwards } from "../src/tour/awards";
import { inspectSeals } from "../src/tour/seals";

describe("regional tour modules", () => {
  it("uses peak occupancy, not the sum of non-overlapping reservations", () => {
    const stations = [{ id: "s", capacity: 4, opensAt: 0, closesAt: 100 }];
    const requests = [
      { id: "a", start: 0, end: 10, partySize: 2, priority: 3 },
      { id: "b", start: 10, end: 20, partySize: 2, priority: 2 },
      { id: "c", start: 0, end: 20, partySize: 2, priority: 1 },
      { id: "d", start: 5, end: 15, partySize: 1, priority: 0 },
    ];
    const before = structuredClone({ stations, requests });
    expect(reserveRest(stations, requests)).toEqual({ ok: true, value: {
      reservations: ["a", "b", "c"].map(requestId => ({ requestId, stationId: "s" })), rejected: ["d"],
    } });
    expect({ stations, requests }).toEqual(before);
  });

  it("assigns adjacent shifts and respects skill, capacity and lexical selection", () => {
    const workers = [
      { id: "z", skills: ["ice"], availableFrom: 0, availableUntil: 30, maxMinutes: 30 },
      { id: "a", skills: ["ice"], availableFrom: 0, availableUntil: 30, maxMinutes: 20 },
    ];
    const shifts = [
      { id: "c", skill: "ice", start: 20, end: 30 },
      { id: "b", skill: "ice", start: 10, end: 20 },
      { id: "a", skill: "ice", start: 0, end: 10 },
    ];
    expect(staffShifts(workers, shifts)).toEqual({ ok: true, value: {
      assigned: [{ shiftId: "a", workerId: "a" }, { shiftId: "b", workerId: "a" }, { shiftId: "c", workerId: "z" }],
      unfilled: [], totals: [{ workerId: "z", minutes: 10 }, { workerId: "a", minutes: 20 }],
    } });
    expect(staffShifts([{ ...workers[0]!, skills: ["ice", "ice"] }], [])).toEqual({ ok: false, code: "INVALID_INPUT" });
  });

  it("scores weather thresholds and reports the worst level", () => {
    expect(assessWeather([
      { id: "a", windKph: 39, gustKph: 99, visibilityMeters: 1000, temperatureC: -20, freezingRain: false },
      { id: "b", windKph: 80, gustKph: 100, visibilityMeters: 199, temperatureC: -21, freezingRain: true },
    ])).toEqual({ ok: true, value: { forecasts: [
      { id: "a", score: 0, level: "green" }, { id: "b", score: 9, level: "red" },
    ], worst: "red" } });
    expect(assessWeather([])).toEqual({ ok: true, value: { forecasts: [], worst: "green" } });
  });

  it("applies return refusal precedence and does not consume rejected quantities", () => {
    const items = [{ id: "x", quantity: 2, unitCents: 50, refundable: true }, { id: "f", quantity: 1, unitCents: 10, refundable: false }];
    const requests = [
      { id: "1", itemId: "missing", quantity: 1, daysAfterPurchase: 31 },
      { id: "2", itemId: "f", quantity: 2, daysAfterPurchase: 31 },
      { id: "3", itemId: "x", quantity: 2, daysAfterPurchase: 31 },
      { id: "4", itemId: "x", quantity: 2, daysAfterPurchase: 30 },
      { id: "5", itemId: "x", quantity: 1, daysAfterPurchase: 1 },
    ];
    expect(processReturns(items, requests)).toEqual({ ok: true, value: {
      decisions: [
        { id: "1", accepted: false, refundCents: 0, reason: "unknown" },
        { id: "2", accepted: false, refundCents: 0, reason: "final-sale" },
        { id: "3", accepted: false, refundCents: 0, reason: "expired" },
        { id: "4", accepted: true, refundCents: 100, reason: "accepted" },
        { id: "5", accepted: false, refundCents: 0, reason: "quantity" },
      ], totalCents: 100,
    } });
    expect(processReturns([{ id: "a", quantity: 1000, unitCents: 1000000, refundable: true },
      { id: "b", quantity: 1, unitCents: 1, refundable: true }], [
      { id: "a", itemId: "a", quantity: 1000, daysAfterPurchase: 0 },
      { id: "b", itemId: "b", quantity: 1, daysAfterPurchase: 0 },
    ])).toEqual({ ok: false, code: "LIMIT_EXCEEDED" });
  });

  it("counts UTF-16 segments, skips unaffordable messages and checks individual limits", () => {
    expect(planMessages([
      { id: "a", text: "😀".repeat(81), priority: 2, urgent: true },
      { id: "b", text: " ", priority: 1, urgent: false },
    ], 1, 1)).toEqual({ ok: true, value: {
      sent: [{ id: "b", segments: 1, costCents: 1 }], deferred: ["a"], totalCents: 1,
    } });
    expect(planMessages([{ id: "x", text: "x".repeat(10000), priority: 0, urgent: true }], 0, 100000))
      .toEqual({ ok: false, code: "LIMIT_EXCEEDED" });
  });

  it("distinguishes due and overdue and blocks only mandatory parts", () => {
    expect(inspectMaintenance([
      { id: "a", intervalKm: 100, sinceServiceKm: 100, mandatory: true },
      { id: "b", intervalKm: 100, sinceServiceKm: 101, mandatory: false },
    ], 0)).toEqual({ ok: true, value: { parts: [
      { id: "a", remainingKm: 0, status: "ok" },
      { id: "b", remainingKm: 0, status: "overdue" },
    ], departureAllowed: true } });
    expect(inspectMaintenance([{ id: "a", intervalKm: 100, sinceServiceKm: 100, mandatory: true }], 1))
      .toEqual({ ok: true, value: { parts: [{ id: "a", remainingKm: 0, status: "due" }], departureAllowed: false } });
  });

  it("ranks ties lexically without excluding eligible non-winners", () => {
    expect(rankAwards([
      { id: "z", points: 2, penalty: 0, eligible: true },
      { id: "a", points: 3, penalty: 1, eligible: true },
      { id: "x", points: 9, penalty: 0, eligible: false },
    ], 1)).toEqual({ ok: true, value: { winners: [{ id: "a", score: 2, rank: 1 }], excluded: ["x"] } });
  });

  it("checks serials and applies seal reason precedence with inclusive dates", () => {
    expect(inspectSeals([
      { id: "a", serial: "A", declaredChecksum: 65, issuedDay: 5, expiresDay: 5 },
      { id: "b", serial: "A", declaredChecksum: 0, issuedDay: 6, expiresDay: 6 },
      { id: "c", serial: "A", declaredChecksum: 0, issuedDay: 0, expiresDay: 4 },
    ], 5)).toEqual({ ok: true, value: { seals: [
      { id: "a", checksum: 65, valid: true, reason: "valid" },
      { id: "b", checksum: 65, valid: false, reason: "future" },
      { id: "c", checksum: 65, valid: false, reason: "expired" },
    ], validCount: 1 } });
    expect(inspectSeals([{ id: "a", serial: "A\n", declaredChecksum: 65, issuedDay: 0, expiresDay: 1 }], 0))
      .toEqual({ ok: false, code: "INVALID_INPUT" });
  });

  it("validates all inputs before reporting duplicate ids or arithmetic limits", () => {
    const message = { id: "x", text: "x".repeat(10000), priority: 0, urgent: true };
    expect(planMessages([message, message, { ...message, id: "bad", text: "" }], 0, 100000))
      .toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(planMessages([message, message], 0, 100000)).toEqual({ ok: false, code: "DUPLICATE_ID" });
    expect(assessWeather(Array(1))).toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(reserveRest([{ id: "same", capacity: 1, opensAt: 0, closesAt: 10 }],
      [{ id: "same", start: 0, end: 1, partySize: 1, priority: 0 }]).ok).toBe(true);
  });
});
