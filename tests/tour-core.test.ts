import { describe, expect, it } from "vitest";
import { assessCustoms, planSlots, priceFuel, allocateInventory, planRoute, makeInvoice } from "../src/tour";
import type { CustomsParcel, DeliveryWindow, FuelLeg, InvoiceItem } from "../src/tour/types";

describe("douane", () => {
  it("applique les exonérations, les arrondis et les inspections par colis", () => {
    expect(assessCustoms([
      { id: "g", zone: "international", category: "gift", valueCents: 5000, weightGrams: 1 },
      { id: "a", zone: "regional", category: "food", valueCents: 101, weightGrams: 10001 },
      { id: "b", zone: "international", category: "toy", valueCents: 20001, weightGrams: 1 },
    ])).toEqual({ ok: true, value: { lines: [
      { id: "g", dutyCents: 0, inspection: false },
      { id: "a", dutyCents: 9, inspection: true },
      { id: "b", dutyCents: 2601, inspection: true },
    ], totalDutyCents: 2610 } });
  });
  it("respecte les priorités d'erreur et la limite inclusive", () => {
    const p: CustomsParcel = { id: "a", zone: "international", category: "gift", valueCents: 1_000_000, weightGrams: 1 };
    expect(assessCustoms([p, p, { ...p, id: " bad" }])).toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(assessCustoms([p, p])).toEqual({ ok: false, code: "DUPLICATE_ID" });
    const parcels = Array.from({ length: 84 }, (_, i) => ({ ...p, id: String(i) }));
    expect(assessCustoms(parcels.slice(0, 83)).ok).toBe(true);
    expect(assessCustoms(parcels)).toEqual({ ok: false, code: "LIMIT_EXCEEDED" });
  });
});

describe("créneaux", () => {
  it("choisit le premier début UTC puis l'identifiant, sans interdire les chevauchements", () => {
    const windows: DeliveryWindow[] = [
      { id: "z", day: 1, startMinute: 60, endMinute: 120, offsetMinutes: 60, capacity: 1 },
      { id: "a", day: 1, startMinute: 0, endMinute: 60, offsetMinutes: 0, capacity: 2 },
    ];
    const requests = ["1", "2", "3", "4"].map(id => ({ id, earliestUtc: 1440, latestUtc: 1500, durationMinutes: 60 }));
    expect(planSlots(windows, requests)).toEqual({ ok: true, value: {
      assignments: [
        { requestId: "1", windowId: "a", startUtc: 1440 },
        { requestId: "2", windowId: "a", startUtc: 1440 },
        { requestId: "3", windowId: "z", startUtc: 1440 },
      ], unassigned: ["4"],
    } });
  });
});

describe("carburant", () => {
  it("arrondit chaque trajet et applique terrain et froid", () => {
    expect(priceFuel([
      { id: "a", distanceKm: 1, loadKg: 0, terrain: "flat", temperatureC: 0 },
      { id: "b", distanceKm: 3, loadKg: 1, terrain: "mountains", temperatureC: -1 },
    ], 7)).toEqual({ ok: true, value: { legs: [
      { id: "a", units: 1, costCents: 7 }, { id: "b", units: 2, costCents: 14 },
    ], totalUnits: 3, totalCostCents: 21 } });
    const leg: FuelLeg = { id: "a", distanceKm: 10000, loadKg: 10000, terrain: "mountains", temperatureC: -1 };
    expect(priceFuel([leg], 100000)).toEqual({ ok: false, code: "LIMIT_EXCEEDED" });
  });
});

describe("inventaire", () => {
  it("sert par priorité, péremption puis id, sans modifier les lots", () => {
    const lots = Object.freeze([
      Object.freeze({ id: "z", sku: "A", quantity: 3, expiresDay: null }),
      Object.freeze({ id: "b", sku: "A", quantity: 2, expiresDay: 10 }),
      Object.freeze({ id: "a", sku: "A", quantity: 2, expiresDay: 10 }),
      Object.freeze({ id: "old", sku: "A", quantity: 8, expiresDay: 9 }),
    ]);
    const orders = Object.freeze([
      Object.freeze({ id: "low", sku: "A", quantity: 4, priority: 0 }),
      Object.freeze({ id: "high", sku: "A", quantity: 3, priority: 1 }),
    ]);
    expect(allocateInventory(lots as unknown as typeof lots[number][], orders as unknown as typeof orders[number][], 10)).toEqual({
      ok: true, value: { allocations: [
        { orderId: "high", lotId: "a", quantity: 2 }, { orderId: "high", lotId: "b", quantity: 1 },
        { orderId: "low", lotId: "b", quantity: 1 }, { orderId: "low", lotId: "z", quantity: 3 },
      ], shortages: [], remaining: [
        { lotId: "z", quantity: 0 }, { lotId: "b", quantity: 0 },
        { lotId: "a", quantity: 0 }, { lotId: "old", quantity: 8 },
      ] },
    });
    expect(allocateInventory([{ id: "x", sku: "a", quantity: 1, expiresDay: null }], [
      { id: "o", sku: "a", quantity: 2, priority: 0 },
    ], 0)).toEqual({ ok: true, value: {
      allocations: [{ orderId: "o", lotId: "x", quantity: 1 }],
      shortages: [{ orderId: "o", quantity: 1 }], remaining: [{ lotId: "x", quantity: 0 }],
    } });
  });
});

describe("itinéraire", () => {
  it("choisit par début, distance et id puis trie les arrêts impossibles", () => {
    expect(planRoute([
      { id: "b", x: 1, y: 0, opensAt: 5, closesAt: 6, serviceMinutes: 1 },
      { id: "a", x: 0, y: 1, opensAt: 5, closesAt: 6, serviceMinutes: 1 },
      { id: "z", x: 10, y: 0, opensAt: 0, closesAt: 1, serviceMinutes: 0 },
      { id: "c", x: 0, y: 1, opensAt: 6, closesAt: 6, serviceMinutes: 0 },
    ], 0, 0, 0)).toEqual({ ok: true, value: {
      visits: [{ id: "a", arrival: 1, start: 5, departure: 6 }, { id: "c", arrival: 6, start: 6, departure: 6 }],
      skipped: ["b", "z"], finishAt: 6, distance: 1,
    } });
  });
});

describe("facturation", () => {
  it("arrondit les demi-centimes par ligne avant sommation", () => {
    const item: InvoiceItem = { id: "a", quantity: 1, unitCents: 5, discountPercent: 10, taxPercent: 50 };
    expect(makeInvoice([item, { ...item, id: "b" }])).toEqual({ ok: true, value: {
      lines: [
        { id: "a", netCents: 4, taxCents: 2, totalCents: 6 },
        { id: "b", netCents: 4, taxCents: 2, totalCents: 6 },
      ], netCents: 8, taxCents: 4, totalCents: 12,
    } });
    expect(makeInvoice([{ ...item, quantity: 1000, unitCents: 1_000_000, discountPercent: 0, taxPercent: 0 }]).ok).toBe(true);
    expect(makeInvoice([{ ...item, quantity: 1000, unitCents: 1_000_000, discountPercent: 0, taxPercent: 1 }])).toEqual({ ok: false, code: "LIMIT_EXCEEDED" });
  });
});
