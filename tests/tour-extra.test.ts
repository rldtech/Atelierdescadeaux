import { describe, expect, it } from "vitest";
import {
  assessCustoms, planSlots, priceFuel, allocateInventory, planRoute, makeInvoice,
  packGifts, assessWeather, staffShifts, processReturns, planMessages, inspectSeals,
} from "../src/tour";
import type { CustomsParcel, Worker } from "../src/tour/types";

describe("emballage", () => {
  it("respecte priorité et double capacité, et garde l'ordre initial des boîtes", () => {
    const boxes = Object.freeze([
      Object.freeze({ id: "z", maxWeightGrams: 3, maxVolumeCm3: 4 }),
      Object.freeze({ id: "a", maxWeightGrams: 4, maxVolumeCm3: 3 }),
    ]);
    const gifts = Object.freeze([
      Object.freeze({ id: "low", weightGrams: 1, volumeCm3: 1, priority: 0 }),
      Object.freeze({ id: "high", weightGrams: 3, volumeCm3: 3, priority: 1 }),
      Object.freeze({ id: "no", weightGrams: 5, volumeCm3: 1, priority: -1 }),
    ]);
    expect(packGifts(gifts as unknown as typeof gifts[number][], boxes as unknown as typeof boxes[number][])).toEqual({
      ok: true, value: {
        packed: [{ giftId: "high", boxId: "a" }, { giftId: "low", boxId: "z" }],
        unpacked: ["no"], boxes: [{ id: "z", weightGrams: 1, volumeCm3: 1 }, { id: "a", weightGrams: 3, volumeCm3: 3 }],
      },
    });
  });
});

describe("météo", () => {
  it("applique les seuils inclusifs et exclusifs", () => {
    expect(assessWeather([
      { id: "g", windKph: 39, gustKph: 99, visibilityMeters: 1000, temperatureC: -20, freezingRain: false },
      { id: "a", windKph: 40, gustKph: 100, visibilityMeters: 1000, temperatureC: -20, freezingRain: false },
      { id: "r", windKph: 80, gustKph: 100, visibilityMeters: 199, temperatureC: -21, freezingRain: true },
    ])).toEqual({ ok: true, value: { forecasts: [
      { id: "g", score: 0, level: "green" }, { id: "a", score: 2, level: "amber" },
      { id: "r", score: 9, level: "red" },
    ], worst: "red" } });
    expect(assessWeather([])).toEqual({ ok: true, value: { forecasts: [], worst: "green" } });
  });
});

describe("équipes", () => {
  it("affecte les postes adjacents sans dépasser le quota ni accepter les chevauchements", () => {
    const workers: Worker[] = [
      { id: "z", skills: ["x"], availableFrom: 0, availableUntil: 100, maxMinutes: 100 },
      { id: "a", skills: ["x"], availableFrom: 0, availableUntil: 100, maxMinutes: 20 },
    ];
    const shifts = [
      { id: "b", skill: "x", start: 10, end: 20 },
      { id: "c", skill: "x", start: 5, end: 15 },
      { id: "a", skill: "x", start: 0, end: 10 },
      { id: "d", skill: "x", start: 20, end: 30 },
    ];
    expect(staffShifts(workers, shifts)).toEqual({ ok: true, value: {
      assigned: [
        { shiftId: "a", workerId: "a" }, { shiftId: "c", workerId: "z" },
        { shiftId: "b", workerId: "a" }, { shiftId: "d", workerId: "z" },
      ], unfilled: [], totals: [{ workerId: "z", minutes: 20 }, { workerId: "a", minutes: 20 }],
    } });
    expect(staffShifts([{ ...workers[0]!, skills: ["x", "x"] }], [])).toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(staffShifts([{ ...workers[0]!, skills: ["x", "x", " "] }], [])).toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(staffShifts([workers[0]!, { ...workers[0]!, skills: ["x", "x"] }], [])).toEqual({ ok: false, code: "INVALID_INPUT" });
  });
});

describe("retours", () => {
  it("applique les motifs dans l'ordre et ne consomme que les retours acceptés", () => {
    expect(processReturns([
      { id: "a", quantity: 2, unitCents: 5, refundable: true },
      { id: "b", quantity: 1, unitCents: 3, refundable: false },
    ], [
      { id: "1", itemId: "missing", quantity: 1, daysAfterPurchase: 31 },
      { id: "2", itemId: "b", quantity: 2, daysAfterPurchase: 31 },
      { id: "3", itemId: "a", quantity: 3, daysAfterPurchase: 31 },
      { id: "4", itemId: "a", quantity: 3, daysAfterPurchase: 0 },
      { id: "5", itemId: "a", quantity: 2, daysAfterPurchase: 30 },
      { id: "6", itemId: "a", quantity: 1, daysAfterPurchase: 0 },
    ])).toEqual({ ok: true, value: { decisions: [
      { id: "1", accepted: false, refundCents: 0, reason: "unknown" },
      { id: "2", accepted: false, refundCents: 0, reason: "final-sale" },
      { id: "3", accepted: false, refundCents: 0, reason: "expired" },
      { id: "4", accepted: false, refundCents: 0, reason: "quantity" },
      { id: "5", accepted: true, refundCents: 10, reason: "accepted" },
      { id: "6", accepted: false, refundCents: 0, reason: "quantity" },
    ], totalCents: 10 } });
    const items = ["a", "b"].map(id => ({ id, quantity: 1000, unitCents: 1_000_000, refundable: true }));
    const requests = items.map(({ id }) => ({ id, itemId: id, quantity: 1000, daysAfterPurchase: 30 }));
    expect(processReturns(items, requests.slice(0, 1)).ok).toBe(true);
    expect(processReturns(items, requests)).toEqual({ ok: false, code: "LIMIT_EXCEEDED" });
  });
});

describe("messages", () => {
  it("compte les unités UTF-16 et continue après un report", () => {
    expect(planMessages([
      { id: "b", text: "😀".repeat(81), priority: 1, urgent: false },
      { id: "a", text: " ", priority: 1, urgent: true },
      { id: "c", text: "x", priority: 0, urgent: false },
    ], 3, 1)).toEqual({ ok: true, value: {
      sent: [{ id: "a", segments: 1, costCents: 2 }, { id: "c", segments: 1, costCents: 1 }],
      deferred: ["b"], totalCents: 3,
    } });
    expect(planMessages([{ id: "x", text: "x".repeat(10000), priority: 0, urgent: true }], 0, 100000))
      .toEqual({ ok: false, code: "LIMIT_EXCEEDED" });
    expect(planMessages([{ id: "x", text: "x".repeat(8000), priority: 0, urgent: true }], 0, 100000))
      .toEqual({ ok: true, value: { sent: [], deferred: ["x"], totalCents: 0 } });
  });
});

describe("scellés", () => {
  it("calcule le contrôle et ordonne les motifs avec dates inclusives", () => {
    const seal = { id: "a", serial: "A1", declaredChecksum: 66, issuedDay: 10, expiresDay: 20 };
    expect(inspectSeals([
      seal, { ...seal, id: "b", issuedDay: 11, declaredChecksum: 0 },
      { ...seal, id: "c", issuedDay: 0, expiresDay: 9, declaredChecksum: 0 },
      { ...seal, id: "d", declaredChecksum: 0 },
    ], 10)).toEqual({ ok: true, value: { seals: [
      { id: "a", checksum: 66, valid: true, reason: "valid" },
      { id: "b", checksum: 66, valid: false, reason: "future" },
      { id: "c", checksum: 66, valid: false, reason: "expired" },
      { id: "d", checksum: 66, valid: false, reason: "checksum" },
    ], validCount: 1 } });
    expect(inspectSeals([{ ...seal, serial: "A\n" }], 10)).toEqual({ ok: false, code: "INVALID_INPUT" });
  });
});

describe("validation commune", () => {
  it("contrôle toutes les valeurs avant de signaler les identifiants dupliqués", () => {
    function check<T extends { id: string }>(entry: T, run: (entries: T[]) => unknown) {
      expect(run([entry, { ...entry }])).toEqual({ ok: false, code: "DUPLICATE_ID" });
      expect(run([entry, { ...entry }, { ...entry, id: " " }])).toEqual({ ok: false, code: "INVALID_INPUT" });
    }
    check({ id: "x", zone: "domestic", category: "gift", valueCents: 0, weightGrams: 1 } as const, assessCustoms);
    check({ id: "x", day: 0, startMinute: 0, endMinute: 1, offsetMinutes: 0, capacity: 1 }, x => planSlots(x, []));
    check({ id: "x", earliestUtc: 0, latestUtc: 1, durationMinutes: 1 }, x => planSlots([], x));
    check({ id: "x", distanceKm: 1, loadKg: 0, terrain: "flat", temperatureC: 0 } as const, x => priceFuel(x, 0));
    check({ id: "x", sku: "s", quantity: 0, expiresDay: null }, x => allocateInventory(x, [], 0));
    check({ id: "x", sku: "s", quantity: 1, priority: 0 }, x => allocateInventory([], x, 0));
    check({ id: "x", x: 0, y: 0, opensAt: 0, closesAt: 0, serviceMinutes: 0 }, x => planRoute(x, 0, 0, 0));
    check({ id: "x", quantity: 1, unitCents: 0, discountPercent: 0, taxPercent: 0 }, makeInvoice);
    check({ id: "x", weightGrams: 1, volumeCm3: 1, priority: 0 }, x => packGifts(x, []));
    check({ id: "x", maxWeightGrams: 0, maxVolumeCm3: 0 }, x => packGifts([], x));
    check({ id: "x", windKph: 0, gustKph: 0, visibilityMeters: 0, temperatureC: 0, freezingRain: false }, assessWeather);
    check({ id: "x", skills: ["s"], availableFrom: 0, availableUntil: 1, maxMinutes: 1 }, x => staffShifts(x, []));
    check({ id: "x", skill: "s", start: 0, end: 1 }, x => staffShifts([], x));
    check({ id: "x", quantity: 1, unitCents: 0, refundable: true }, x => processReturns(x, []));
    check({ id: "x", itemId: "s", quantity: 1, daysAfterPurchase: 0 }, x => processReturns([], x));
    check({ id: "x", text: "a", priority: 0, urgent: false }, x => planMessages(x, 0, 0));
    check({ id: "x", serial: "A", declaredChecksum: 0, issuedDay: 0, expiresDay: 0 }, x => inspectSeals(x, 0));
  });
  it("rejette les tableaux creux dans chacun des ateliers", () => {
    const hole = Array(1);
    const results = [
      assessCustoms(hole), planSlots(hole, []), planSlots([], hole), priceFuel(hole, 0),
      allocateInventory(hole, [], 0), allocateInventory([], hole, 0), planRoute(hole, 0, 0, 0),
      makeInvoice(hole), packGifts(hole, []), packGifts([], hole), assessWeather(hole),
      staffShifts(hole, []), staffShifts([], hole), processReturns(hole, []), processReturns([], hole),
      planMessages(hole, 0, 0), inspectSeals(hole, 0),
      staffShifts([{ id: "a", skills: hole, availableFrom: 0, availableUntil: 1, maxMinutes: 1 }], []),
    ];
    for (const result of results) expect(result).toEqual({ ok: false, code: "INVALID_INPUT" });
  });
  it("contrôle les champs et fait primer INVALID_INPUT sur les doublons", () => {
    const p: CustomsParcel = { id: "a", zone: "domestic", category: "gift", valueCents: 0, weightGrams: 1 };
    expect(assessCustoms([p, p, null as unknown as CustomsParcel])).toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(planSlots([], [{ id: "x", earliestUtc: 0, latestUtc: 0, durationMinutes: 1 }])).toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(assessWeather([{ id: "x", windKph: 40, gustKph: 39, visibilityMeters: 0, temperatureC: 0, freezingRain: false }])).toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(planMessages([{ id: "x", text: "", priority: 0, urgent: false }], 0, 0)).toEqual({ ok: false, code: "INVALID_INPUT" });
  });
});
