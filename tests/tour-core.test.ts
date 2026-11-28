import { describe, expect, it } from "vitest";
import { assessCustoms, planSlots, priceFuel, allocateInventory, planRoute, makeInvoice, packGifts, assessWeather, staffShifts, processReturns, planMessages, inspectSeals } from "../src/tour";

describe("ateliers de la tournée", () => {
  it("calcule la douane par colis et applique les seuils stricts", () => {
    expect(assessCustoms([
      { id: "g", zone: "international", category: "gift", valueCents: 5000, weightGrams: 1 },
      { id: "f", zone: "international", category: "food", valueCents: 20001, weightGrams: 10001 },
      { id: "t", zone: "domestic", category: "toy", valueCents: 1, weightGrams: 1 },
    ])).toEqual({ ok: true, value: { lines: [{ id: "g", dutyCents: 0, inspection: false }, { id: "f", dutyCents: 3001, inspection: true }, { id: "t", dutyCents: 1, inspection: false }], totalDutyCents: 3002 } });
  });
  it("attribue les créneaux au plus tôt, départage et respecte la capacité", () => {
    const windows = [{ id: "b", day: 1, startMinute: 60, endMinute: 120, offsetMinutes: 60, capacity: 1 }, { id: "a", day: 1, startMinute: 60, endMinute: 120, offsetMinutes: 60, capacity: 1 }];
    const requests = ["x", "y", "z"].map(id => ({ id, earliestUtc: 1440, latestUtc: 1500, durationMinutes: 60 }));
    expect(planSlots(windows, requests)).toEqual({ ok: true, value: { assignments: [{ requestId: "x", windowId: "a", startUtc: 1440 }, { requestId: "y", windowId: "b", startUtc: 1440 }], unassigned: ["z"] } });
  });
  it("arrondit et limite le carburant", () => {
    expect(priceFuel([{ id: "x", distanceKm: 1, terrain: "hills", temperatureC: -1, loadKg: 1 }], 3)).toEqual({ ok: true, value: { legs: [{ id: "x", units: 1, costCents: 3 }], totalUnits: 1, totalCostCents: 3 } });
    expect(priceFuel([{ id: "x", distanceKm: 10000, terrain: "mountains", temperatureC: -1, loadKg: 10000 }], 100000)).toEqual({ ok: false, code: "LIMIT_EXCEEDED" });
  });
  it("alloue par priorité et péremption sans modifier les lots", () => {
    const lots = [{ id: "z", sku: "s", quantity: 3, expiresDay: null }, { id: "a", sku: "s", quantity: 2, expiresDay: 4 }, { id: "e", sku: "s", quantity: 9, expiresDay: 2 }];
    const orders = [{ id: "b", sku: "s", quantity: 4, priority: 1 }, { id: "a", sku: "s", quantity: 3, priority: 2 }];
    const before = structuredClone({ lots, orders });
    expect(allocateInventory(lots, orders, 3)).toEqual({ ok: true, value: { allocations: [{ orderId: "a", lotId: "a", quantity: 2 }, { orderId: "a", lotId: "z", quantity: 1 }, { orderId: "b", lotId: "z", quantity: 2 }], shortages: [{ orderId: "b", quantity: 2 }], remaining: [{ lotId: "z", quantity: 0 }, { lotId: "a", quantity: 0 }, { lotId: "e", quantity: 9 }] } });
    expect({ lots, orders }).toEqual(before);
  });
  it("ordonne la route par début, distance et identifiant", () => {
    expect(planRoute([{ id: "b", x: 1, y: 0, opensAt: 5, closesAt: 10, serviceMinutes: 1 }, { id: "a", x: -1, y: 0, opensAt: 5, closesAt: 10, serviceMinutes: 1 }, { id: "z", x: 50, y: 0, opensAt: 0, closesAt: 1, serviceMinutes: 0 }], 0, 0, 0)).toEqual({ ok: true, value: { visits: [{ id: "a", arrival: 1, start: 5, departure: 6 }, { id: "b", arrival: 8, start: 8, departure: 9 }], skipped: ["z"], finishAt: 9, distance: 3 } });
  });
  it("arrondit remise et taxe par ligne", () => {
    expect(makeInvoice([{ id: "x", quantity: 1, unitCents: 5, discountPercent: 10, taxPercent: 25 }])).toEqual({ ok: true, value: { lines: [{ id: "x", netCents: 4, taxCents: 1, totalCents: 5 }], netCents: 4, taxCents: 1, totalCents: 5 } });
  });
  it("choisit la boîte de plus petit id compatible", () => {
    expect(packGifts([{ id: "b", weightGrams: 2, volumeCm3: 1, priority: 1 }, { id: "a", weightGrams: 1, volumeCm3: 2, priority: 1 }], [{ id: "z", maxWeightGrams: 2, maxVolumeCm3: 2 }, { id: "a", maxWeightGrams: 2, maxVolumeCm3: 2 }])).toEqual({ ok: true, value: { packed: [{ giftId: "a", boxId: "a" }, { giftId: "b", boxId: "z" }], unpacked: [], boxes: [{ id: "z", weightGrams: 2, volumeCm3: 1 }, { id: "a", weightGrams: 1, volumeCm3: 2 }] } });
  });
  it("cumule les seuils météo", () => {
    expect(assessWeather([{ id: "x", windKph: 80, gustKph: 100, visibilityMeters: 199, temperatureC: -21, freezingRain: true }])).toEqual({ ok: true, value: { forecasts: [{ id: "x", score: 9, level: "red" }], worst: "red" } });
    expect(assessWeather([])).toEqual({ ok: true, value: { forecasts: [], worst: "green" } });
  });
  it("affecte les postes adjacents sans chevauchement", () => {
    expect(staffShifts([{ id: "a", skills: ["s"], availableFrom: 0, availableUntil: 20, maxMinutes: 20 }], [{ id: "b", skill: "s", start: 10, end: 20 }, { id: "a", skill: "s", start: 0, end: 10 }, { id: "c", skill: "s", start: 5, end: 12 }])).toEqual({ ok: true, value: { assigned: [{ shiftId: "a", workerId: "a" }, { shiftId: "b", workerId: "a" }], unfilled: ["c"], totals: [{ workerId: "a", minutes: 20 }] } });
    expect(staffShifts([{ id: "a", skills: ["x", "x"], availableFrom: 0, availableUntil: 1, maxMinutes: 1 }], [])).toEqual({ ok: false, code: "INVALID_INPUT" });
  });
  it("respecte la priorité des motifs de retour et les quantités", () => {
    expect(processReturns([{ id: "i", quantity: 2, unitCents: 20, refundable: true }, { id: "f", quantity: 1, unitCents: 1, refundable: false }], [{ id: "a", itemId: "f", quantity: 1, daysAfterPurchase: 31 }, { id: "b", itemId: "i", quantity: 2, daysAfterPurchase: 30 }, { id: "c", itemId: "i", quantity: 1, daysAfterPurchase: 0 }, { id: "d", itemId: "missing", quantity: 1, daysAfterPurchase: 31 }])).toEqual({ ok: true, value: { decisions: [{ id: "a", accepted: false, refundCents: 0, reason: "final-sale" }, { id: "b", accepted: true, refundCents: 40, reason: "accepted" }, { id: "c", accepted: false, refundCents: 0, reason: "quantity" }, { id: "d", accepted: false, refundCents: 0, reason: "unknown" }], totalCents: 40 } });
  });
  it("diffère les messages trop coûteux mais poursuit la sélection", () => {
    expect(planMessages([{ id: "a", text: "😀".repeat(81), priority: 2, urgent: false }, { id: "b", text: " ", priority: 1, urgent: false }], 10, 10)).toEqual({ ok: true, value: { sent: [{ id: "b", segments: 1, costCents: 10 }], deferred: ["a"], totalCents: 10 } });
    expect(planMessages([{ id: "a", text: "x".repeat(10000), priority: 0, urgent: true }], 0, 100000)).toEqual({ ok: false, code: "LIMIT_EXCEEDED" });
  });
  it("contrôle les scellés et les dates inclusives", () => {
    expect(inspectSeals([{ id: "a", serial: "A", declaredChecksum: 65, issuedDay: 1, expiresDay: 1 }, { id: "b", serial: "A", declaredChecksum: 0, issuedDay: 2, expiresDay: 2 }], 1)).toEqual({ ok: true, value: { seals: [{ id: "a", checksum: 65, valid: true, reason: "valid" }, { id: "b", checksum: 65, valid: false, reason: "future" }], validCount: 1 } });
    expect(inspectSeals([{ id: "a", serial: "A\n", declaredChecksum: 65, issuedDay: 1, expiresDay: 1 }], 1)).toEqual({ ok: false, code: "INVALID_INPUT" });
  });
});
