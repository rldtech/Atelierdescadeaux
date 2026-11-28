import { describe, expect, it } from "vitest";
import {
  assessCustoms, planSlots, priceFuel, allocateInventory, planRoute, makeInvoice,
  packGifts, assessWeather, staffShifts, processReturns, planMessages, inspectSeals,
  assignPermits, reserveRest, monitorCooling, applyVouchers, simulateBattery,
  inspectMaintenance, calculateTolls, calculateEmissions, allocateRations,
  assessBeacons, rankAwards, calculateDelays,
} from "../src/tour";

describe("ateliers de la tournée", () => {
  it("calcule la douane par colis et respecte les seuils", () => {
    expect(assessCustoms([
      { id: "a", zone: "international", category: "gift", valueCents: 5000, weightGrams: 1 },
      { id: "b", zone: "international", category: "food", valueCents: 20001, weightGrams: 10001 },
      { id: "c", zone: "domestic", category: "toy", valueCents: 1, weightGrams: 1 },
    ])).toEqual({ ok: true, value: { lines: [
      { id: "a", dutyCents: 0, inspection: false },
      { id: "b", dutyCents: 3001, inspection: true },
      { id: "c", dutyCents: 1, inspection: false },
    ], totalDutyCents: 3002 } });
  });

  it("attribue les créneaux au plus tôt avec conversion UTC et capacités", () => {
    expect(planSlots([
      { id: "z", day: 1, startMinute: 60, endMinute: 120, offsetMinutes: 60, capacity: 1 },
      { id: "a", day: 1, startMinute: 0, endMinute: 60, offsetMinutes: 0, capacity: 1 },
    ], [
      { id: "x", earliestUtc: 1440, latestUtc: 1500, durationMinutes: 60 },
      { id: "y", earliestUtc: 1440, latestUtc: 1500, durationMinutes: 60 },
      { id: "z", earliestUtc: 1440, latestUtc: 1500, durationMinutes: 1 },
    ])).toEqual({ ok: true, value: { assignments: [
      { requestId: "x", windowId: "a", startUtc: 1440 },
      { requestId: "y", windowId: "z", startUtc: 1440 },
    ], unassigned: ["z"] } });
  });

  it("arrondit le carburant par trajet", () => {
    expect(priceFuel([
      { id: "a", distanceKm: 1, loadKg: 0, terrain: "flat", temperatureC: 0 },
      { id: "b", distanceKm: 10, loadKg: 1, terrain: "mountains", temperatureC: -1 },
    ], 4)).toEqual({ ok: true, value: { legs: [{ id: "a", units: 1, costCents: 4 }, { id: "b", units: 7, costCents: 28 }], totalUnits: 8, totalCostCents: 32 } });
  });

  it("alloue par priorité et péremption, sans toucher les lots expirés", () => {
    expect(allocateInventory([
      { id: "z", sku: "s", quantity: 3, expiresDay: null },
      { id: "a", sku: "s", quantity: 2, expiresDay: 5 },
      { id: "old", sku: "s", quantity: 9, expiresDay: 4 },
    ], [
      { id: "low", sku: "s", quantity: 2, priority: 0 },
      { id: "high", sku: "s", quantity: 4, priority: 1 },
    ], 5)).toEqual({ ok: true, value: {
      allocations: [{ orderId: "high", lotId: "a", quantity: 2 }, { orderId: "high", lotId: "z", quantity: 2 }, { orderId: "low", lotId: "z", quantity: 1 }],
      shortages: [{ orderId: "low", quantity: 1 }],
      remaining: [{ lotId: "z", quantity: 0 }, { lotId: "a", quantity: 0 }, { lotId: "old", quantity: 9 }],
    } });
  });

  it("choisit les étapes réalisables par début puis distance", () => {
    expect(planRoute([
      { id: "b", x: 2, y: 0, opensAt: 10, closesAt: 20, serviceMinutes: 1 },
      { id: "a", x: 1, y: 0, opensAt: 10, closesAt: 20, serviceMinutes: 1 },
      { id: "skip", x: 100, y: 0, opensAt: 0, closesAt: 5, serviceMinutes: 0 },
    ], 0, 0, 0)).toEqual({ ok: true, value: { visits: [
      { id: "a", arrival: 1, start: 10, departure: 11 },
      { id: "b", arrival: 12, start: 12, departure: 13 },
    ], skipped: ["skip"], finishAt: 13, distance: 2 } });
  });

  it("arrondit les remises et taxes de chaque ligne", () => {
    expect(makeInvoice([{ id: "a", quantity: 1, unitCents: 5, discountPercent: 10, taxPercent: 50 }])).toEqual({
      ok: true, value: { lines: [{ id: "a", netCents: 4, taxCents: 2, totalCents: 6 }], netCents: 4, taxCents: 2, totalCents: 6 },
    });
  });

  it("emballe selon priorité et les deux capacités", () => {
    expect(packGifts([
      { id: "b", weightGrams: 2, volumeCm3: 1, priority: 0 },
      { id: "a", weightGrams: 1, volumeCm3: 2, priority: 0 },
      { id: "c", weightGrams: 3, volumeCm3: 3, priority: -1 },
    ], [{ id: "z", maxWeightGrams: 2, maxVolumeCm3: 2 }, { id: "a", maxWeightGrams: 2, maxVolumeCm3: 2 }])).toEqual({
      ok: true, value: { packed: [{ giftId: "a", boxId: "a" }, { giftId: "b", boxId: "z" }], unpacked: ["c"], boxes: [{ id: "z", weightGrams: 2, volumeCm3: 1 }, { id: "a", weightGrams: 1, volumeCm3: 2 }] },
    });
  });

  it("évalue les seuils météo cumulatifs", () => {
    expect(assessWeather([
      { id: "a", windKph: 39, gustKph: 39, visibilityMeters: 1000, temperatureC: -20, freezingRain: false },
      { id: "b", windKph: 80, gustKph: 100, visibilityMeters: 199, temperatureC: -21, freezingRain: true },
    ])).toEqual({ ok: true, value: { forecasts: [{ id: "a", score: 0, level: "green" }, { id: "b", score: 9, level: "red" }], worst: "red" } });
  });

  it("respecte les compétences, limites et postes adjacents", () => {
    expect(staffShifts([
      { id: "b", skills: ["x"], availableFrom: 0, availableUntil: 30, maxMinutes: 30 },
      { id: "a", skills: ["x"], availableFrom: 0, availableUntil: 30, maxMinutes: 20 },
    ], [
      { id: "s2", skill: "x", start: 10, end: 20 }, { id: "s1", skill: "x", start: 0, end: 10 },
      { id: "s3", skill: "x", start: 5, end: 15 }, { id: "s4", skill: "y", start: 20, end: 30 },
    ])).toEqual({ ok: true, value: { assigned: [{ shiftId: "s1", workerId: "a" }, { shiftId: "s3", workerId: "b" }, { shiftId: "s2", workerId: "a" }], unfilled: ["s4"], totals: [{ workerId: "b", minutes: 10 }, { workerId: "a", minutes: 20 }] } });
  });

  it("traite les retours avec les motifs prioritaires et les quantités restantes", () => {
    expect(processReturns([{ id: "i", quantity: 2, unitCents: 100, refundable: true }, { id: "f", quantity: 1, unitCents: 5, refundable: false }], [
      { id: "a", itemId: "i", quantity: 1, daysAfterPurchase: 30 },
      { id: "b", itemId: "i", quantity: 2, daysAfterPurchase: 0 },
      { id: "c", itemId: "f", quantity: 2, daysAfterPurchase: 31 },
      { id: "d", itemId: "none", quantity: 1, daysAfterPurchase: 31 },
    ])).toEqual({ ok: true, value: { decisions: [
      { id: "a", accepted: true, refundCents: 100, reason: "accepted" },
      { id: "b", accepted: false, refundCents: 0, reason: "quantity" },
      { id: "c", accepted: false, refundCents: 0, reason: "final-sale" },
      { id: "d", accepted: false, refundCents: 0, reason: "unknown" },
    ], totalCents: 100 } });
  });

  it("diffère les messages trop chers et poursuit la sélection UTF-16", () => {
    expect(planMessages([
      { id: "big", text: "😀".repeat(81), priority: 2, urgent: true },
      { id: "small", text: " ", priority: 1, urgent: false },
    ], 10, 10)).toEqual({ ok: true, value: { sent: [{ id: "small", segments: 1, costCents: 10 }], deferred: ["big"], totalCents: 10 } });
    expect(planMessages([{ id: "x", text: "x".repeat(10000), priority: 0, urgent: true }], 0, 100000)).toEqual({ ok: false, code: "LIMIT_EXCEEDED" });
  });

  it("contrôle les scellés même en cas de refus et rejette les sauts de ligne", () => {
    expect(inspectSeals([
      { id: "a", serial: "A1", declaredChecksum: 66, issuedDay: 1, expiresDay: 3 },
      { id: "b", serial: "A1", declaredChecksum: 0, issuedDay: 3, expiresDay: 4 },
    ], 2)).toEqual({ ok: true, value: { seals: [{ id: "a", checksum: 66, valid: true, reason: "valid" }, { id: "b", checksum: 66, valid: false, reason: "future" }], validCount: 1 } });
    expect(inspectSeals([{ id: "a", serial: "A\n", declaredChecksum: 0, issuedDay: 0, expiresDay: 1 }], 0)).toEqual({ ok: false, code: "INVALID_INPUT" });
  });

  it("choisit les permis valides expirant le plus tôt", () => {
    expect(assignPermits([
      { id: "z", zone: "X", beginsDay: 0, endsDay: 5, entries: 1 },
      { id: "a", zone: "X", beginsDay: 0, endsDay: 5, entries: 1 },
    ], [{ id: "a", zone: "X", day: 5 }, { id: "b", zone: "X", day: 5 }, { id: "c", zone: "X", day: 5 }])).toEqual({
      ok: true, value: { crossings: [{ crossingId: "a", permitId: "a" }, { crossingId: "b", permitId: "z" }], rejected: ["c"], remaining: [{ permitId: "z", entries: 0 }, { permitId: "a", entries: 0 }] },
    });
  });

  it("calcule la capacité simultanée des réservations semi-ouvertes", () => {
    expect(reserveRest([{ id: "s", capacity: 3, opensAt: 0, closesAt: 30 }], [
      { id: "a", start: 0, end: 10, partySize: 2, priority: 3 },
      { id: "b", start: 10, end: 20, partySize: 2, priority: 2 },
      { id: "c", start: 5, end: 15, partySize: 1, priority: 1 },
      { id: "d", start: 5, end: 15, partySize: 1, priority: 0 },
    ])).toEqual({ ok: true, value: { reservations: [{ requestId: "a", stationId: "s" }, { requestId: "b", stationId: "s" }, { requestId: "c", stationId: "s" }], rejected: ["d"] } });
  });

  it("détecte les séquences de températures hors plage", () => {
    expect(monitorCooling([{ id: "b", minute: 1, temperatureC: 9 }, { id: "a", minute: 1, temperatureC: -1 }, { id: "c", minute: 2, temperatureC: 0 }], 0, 8, 2)).toEqual({
      ok: true, value: { samples: [{ id: "a", outside: true, consecutive: 1, alert: false }, { id: "b", outside: true, consecutive: 2, alert: true }, { id: "c", outside: false, consecutive: 0, alert: false }], firstAlertId: "b" },
    });
  });

  it("choisit la meilleure remise positive et consomme les utilisations", () => {
    expect(applyVouchers([
      { id: "z", percent: 50, limitCents: 10, startsDay: 1, endsDay: 1, uses: 1 },
      { id: "a", percent: 50, limitCents: 10, startsDay: 1, endsDay: 1, uses: 1 },
    ], [{ id: "x", amountCents: 30, day: 1 }, { id: "y", amountCents: 1, day: 1 }, { id: "z", amountCents: 30, day: 1 }])).toEqual({
      ok: true, value: { orders: [{ id: "x", voucherId: "a", discountCents: 10 }, { id: "y", voucherId: null, discountCents: 0 }, { id: "z", voucherId: "z", discountCents: 10 }], totalDiscountCents: 20, remaining: [{ id: "z", uses: 0 }, { id: "a", uses: 0 }] },
    });
  });

  it("arrête la batterie avant un trajet impossible", () => {
    expect(simulateBattery([{ id: "a", consumption: 3, chargeAfter: 10 }, { id: "b", consumption: 6, chargeAfter: 0 }], 5, 3)).toEqual({
      ok: true, value: { completed: [{ id: "a", before: 3, after: 5 }], stoppedAt: "b", finalCharge: 5 },
    });
  });

  it("respecte les seuils stricts de maintenance", () => {
    expect(inspectMaintenance([{ id: "a", intervalKm: 10, sinceServiceKm: 10, mandatory: true }, { id: "b", intervalKm: 10, sinceServiceKm: 11, mandatory: false }], 0)).toEqual({
      ok: true, value: { parts: [{ id: "a", remainingKm: 0, status: "ok" }, { id: "b", remainingKm: 0, status: "overdue" }], departureAllowed: true },
    });
  });

  it("plafonne les péages indépendamment par jour", () => {
    expect(calculateTolls([{ id: "a", day: 0, amountCents: 7, exempt: false }, { id: "b", day: 0, amountCents: 9, exempt: true }, { id: "c", day: 0, amountCents: 8, exempt: false }, { id: "d", day: 1, amountCents: 8, exempt: false }], 10)).toEqual({
      ok: true, value: { passages: [{ id: "a", chargedCents: 7 }, { id: "b", chargedCents: 0 }, { id: "c", chargedCents: 3 }, { id: "d", chargedCents: 8 }], totalCents: 18 },
    });
  });

  it("somme les émissions brutes et arrondit par personne", () => {
    expect(calculateEmissions([{ id: "a", distanceKm: 3, gramsPerKm: 5, passengers: 2 }])).toEqual({ ok: true, value: { legs: [{ id: "a", grossGrams: 15, perPersonGrams: 8 }], grossGrams: 15 } });
    expect(calculateEmissions([{ id: "a", distanceKm: 100000, gramsPerKm: 10001, passengers: 1 }])).toEqual({ ok: false, code: "LIMIT_EXCEEDED" });
  });

  it("répartit les rations partielles seulement au-dessus du minimum", () => {
    expect(allocateRations([{ id: "a", quantity: 5, minimum: 3, priority: 2 }, { id: "b", quantity: 3, minimum: 2, priority: 1 }, { id: "c", quantity: 1, minimum: 1, priority: 0 }], 6)).toEqual({
      ok: true, value: { fulfilled: [{ id: "a", quantity: 5 }, { id: "c", quantity: 1 }], rejected: ["b"], remaining: 0 },
    });
  });

  it("retient la dernière lecture et privilégie stale sur weak", () => {
    expect(assessBeacons([{ id: "z", beacon: "B", minute: 5, signal: 80 }, { id: "a", beacon: "B", minute: 5, signal: 0 }, { id: "b", beacon: "A", minute: 10, signal: 10 }], 10, 4, 20)).toEqual({
      ok: true, value: { beacons: [{ beacon: "A", latestId: "b", age: 0, status: "weak" }, { beacon: "B", latestId: "a", age: 5, status: "stale" }] },
    });
  });

  it("classe les participants éligibles et exclut uniquement les inéligibles", () => {
    expect(rankAwards([{ id: "z", points: 10, penalty: 1, eligible: true }, { id: "a", points: 9, penalty: 0, eligible: true }, { id: "x", points: 1, penalty: 10, eligible: false }], 1)).toEqual({
      ok: true, value: { winners: [{ id: "a", score: 9, rank: 1 }], excluded: ["x"] },
    });
  });

  it("calcule le pic après récupération", () => {
    expect(calculateDelays([{ id: "a", delayMinutes: 10, recoveredMinutes: 8 }, { id: "b", delayMinutes: 0, recoveredMinutes: 30 }], 5)).toEqual({
      ok: true, value: { events: [{ id: "a", delayMinutes: 7 }, { id: "b", delayMinutes: 0 }], finalDelayMinutes: 0, peakDelayMinutes: 7 },
    });
  });
});
