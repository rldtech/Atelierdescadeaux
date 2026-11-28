import { describe, expect, it } from "vitest";
import { assessCustoms, planSlots, priceFuel, allocateInventory, planRoute, makeInvoice, packGifts, assessWeather, staffShifts, processReturns, planMessages, inspectSeals } from "../src/tour";

describe("tour: premiers ateliers", () => {
  it("calcule les taxes par colis et leurs inspections", () => {
    expect(assessCustoms([
      { id: "gift", zone: "international", category: "gift", valueCents: 5000, weightGrams: 1 },
      { id: "food", zone: "regional", category: "food", valueCents: 101, weightGrams: 10001 },
      { id: "toy", zone: "international", category: "toy", valueCents: 20001, weightGrams: 1 },
    ])).toEqual({ ok: true, value: { lines: [
      { id: "gift", dutyCents: 0, inspection: false },
      { id: "food", dutyCents: 9, inspection: true },
      { id: "toy", dutyCents: 2601, inspection: true },
    ], totalDutyCents: 2610 } });
  });

  it("sélectionne les créneaux UTC et respecte leur capacité", () => {
    const windows = [
      { id: "b", day: 1, startMinute: 0, endMinute: 100, offsetMinutes: 60, capacity: 1 },
      { id: "a", day: 1, startMinute: 0, endMinute: 100, offsetMinutes: 60, capacity: 1 },
    ];
    const requests = ["x", "y", "z"].map(id => ({ id, earliestUtc: 1300, latestUtc: 1450, durationMinutes: 30 }));
    expect(planSlots(windows, requests)).toEqual({ ok: true, value: { assignments: [
      { requestId: "x", windowId: "a", startUtc: 1380 }, { requestId: "y", windowId: "b", startUtc: 1380 },
    ], unassigned: ["z"] } });
  });

  it("arrondit le carburant par trajet", () => {
    expect(priceFuel([
      { id: "a", distanceKm: 1, loadKg: 0, terrain: "flat", temperatureC: 0 },
      { id: "b", distanceKm: 2, loadKg: 100, terrain: "mountains", temperatureC: -1 },
    ], 4)).toEqual({ ok: true, value: { legs: [{ id: "a", units: 1, costCents: 4 }, { id: "b", units: 3, costCents: 12 }], totalUnits: 4, totalCostCents: 16 } });
  });

  it("alloue les lots non expirés par priorité et expiration", () => {
    const lots = [{ id: "z", sku: "x", quantity: 3, expiresDay: null }, { id: "a", sku: "x", quantity: 2, expiresDay: 5 }, { id: "old", sku: "x", quantity: 9, expiresDay: 4 }];
    const orders = [{ id: "low", sku: "x", quantity: 2, priority: 0 }, { id: "high", sku: "x", quantity: 4, priority: 1 }];
    expect(allocateInventory(lots, orders, 5)).toEqual({ ok: true, value: { allocations: [
      { orderId: "high", lotId: "a", quantity: 2 }, { orderId: "high", lotId: "z", quantity: 2 }, { orderId: "low", lotId: "z", quantity: 1 },
    ], shortages: [{ orderId: "low", quantity: 1 }], remaining: [{ lotId: "z", quantity: 0 }, { lotId: "a", quantity: 0 }, { lotId: "old", quantity: 9 }] } });
    expect(lots[0]?.quantity).toBe(3);
  });

  it("calcule la tournée en départageant les débuts de service", () => {
    expect(planRoute([
      { id: "b", x: 2, y: 0, opensAt: 10, closesAt: 20, serviceMinutes: 1 },
      { id: "a", x: 1, y: 0, opensAt: 10, closesAt: 20, serviceMinutes: 1 },
      { id: "skip", x: 99, y: 0, opensAt: 0, closesAt: 1, serviceMinutes: 0 },
    ], 0, 0, 0)).toEqual({ ok: true, value: { visits: [
      { id: "a", arrival: 1, start: 10, departure: 11 },
      { id: "b", arrival: 12, start: 12, departure: 13 },
    ], skipped: ["skip"], finishAt: 13, distance: 2 } });
  });

  it("arrondit séparément remise et taxe par ligne", () => {
    expect(makeInvoice([{ id: "a", quantity: 1, unitCents: 5, discountPercent: 10, taxPercent: 50 }]))
      .toEqual({ ok: true, value: { lines: [{ id: "a", netCents: 4, taxCents: 2, totalCents: 6 }], netCents: 4, taxCents: 2, totalCents: 6 } });
  });

  it("emballe par priorité dans la première boîte admissible", () => {
    expect(packGifts([{ id: "z", priority: 0, weightGrams: 2, volumeCm3: 2 }, { id: "a", priority: 1, weightGrams: 2, volumeCm3: 2 }],
      [{ id: "b", maxWeightGrams: 2, maxVolumeCm3: 2 }, { id: "a", maxWeightGrams: 2, maxVolumeCm3: 2 }]))
      .toEqual({ ok: true, value: { packed: [{ giftId: "a", boxId: "a" }, { giftId: "z", boxId: "b" }], unpacked: [], boxes: [{ id: "b", weightGrams: 2, volumeCm3: 2 }, { id: "a", weightGrams: 2, volumeCm3: 2 }] } });
  });

  it("applique les seuils météorologiques inclusifs et exclusifs", () => {
    expect(assessWeather([
      { id: "a", windKph: 39, gustKph: 99, visibilityMeters: 1000, temperatureC: -20, freezingRain: false },
      { id: "b", windKph: 80, gustKph: 100, visibilityMeters: 199, temperatureC: -21, freezingRain: true },
    ])).toEqual({ ok: true, value: { forecasts: [{ id: "a", score: 0, level: "green" }, { id: "b", score: 9, level: "red" }], worst: "red" } });
  });

  it("gère les postes adjacents, les chevauchements et le maximum", () => {
    const workers = [{ id: "a", skills: ["x"], availableFrom: 0, availableUntil: 100, maxMinutes: 20 }];
    const shifts = [{ id: "a", skill: "x", start: 0, end: 10 }, { id: "b", skill: "x", start: 5, end: 10 }, { id: "c", skill: "x", start: 10, end: 20 }, { id: "d", skill: "x", start: 20, end: 21 }];
    expect(staffShifts(workers, shifts)).toEqual({ ok: true, value: { assigned: [{ shiftId: "a", workerId: "a" }, { shiftId: "c", workerId: "a" }], unfilled: ["b", "d"], totals: [{ workerId: "a", minutes: 20 }] } });
  });

  it("applique les motifs de refus des retours dans l'ordre", () => {
    const items = [{ id: "x", quantity: 2, unitCents: 50, refundable: true }, { id: "y", quantity: 1, unitCents: 5, refundable: false }];
    const requests = [
      { id: "a", itemId: "missing", quantity: 1, daysAfterPurchase: 31 },
      { id: "b", itemId: "y", quantity: 2, daysAfterPurchase: 31 },
      { id: "c", itemId: "x", quantity: 3, daysAfterPurchase: 31 },
      { id: "d", itemId: "x", quantity: 2, daysAfterPurchase: 30 },
      { id: "e", itemId: "x", quantity: 1, daysAfterPurchase: 0 },
    ];
    expect(processReturns(items, requests)).toEqual({ ok: true, value: { decisions: [
      { id: "a", accepted: false, refundCents: 0, reason: "unknown" }, { id: "b", accepted: false, refundCents: 0, reason: "final-sale" },
      { id: "c", accepted: false, refundCents: 0, reason: "expired" }, { id: "d", accepted: true, refundCents: 100, reason: "accepted" },
      { id: "e", accepted: false, refundCents: 0, reason: "quantity" },
    ], totalCents: 100 } });
  });

  it("diffère les messages trop coûteux mais continue la sélection", () => {
    expect(planMessages([{ id: "big", priority: 1, text: "😀".repeat(81), urgent: true }, { id: "small", priority: 0, text: " ", urgent: false }], 10, 10))
      .toEqual({ ok: true, value: { sent: [{ id: "small", segments: 1, costCents: 10 }], deferred: ["big"], totalCents: 10 } });
    expect(planMessages([{ id: "large", priority: 0, text: "x".repeat(10000), urgent: true }], 0, 100000)).toEqual({ ok: false, code: "LIMIT_EXCEEDED" });
  });

  it("inspecte les scellés selon la priorité des motifs", () => {
    expect(inspectSeals([{ id: "a", serial: "A", declaredChecksum: 0, issuedDay: 11, expiresDay: 12 }, { id: "b", serial: "A", declaredChecksum: 65, issuedDay: 10, expiresDay: 10 }], 10))
      .toEqual({ ok: true, value: { seals: [{ id: "a", checksum: 65, valid: false, reason: "future" }, { id: "b", checksum: 65, valid: true, reason: "valid" }], validCount: 1 } });
    expect(inspectSeals([{ id: "x", serial: "A\n", declaredChecksum: 65, issuedDay: 0, expiresDay: 0 }], 0)).toEqual({ ok: false, code: "INVALID_INPUT" });
  });
});
