import { describe, expect, it } from "vitest";
import * as tour from "../src/tour";

const cases: { name: string; record: object; run: (records: unknown[]) => unknown }[] = [
  { name: "customs", record: { id: "x", zone: "domestic", category: "gift", valueCents: 0, weightGrams: 1 }, run: a => tour.assessCustoms(a as Parameters<typeof tour.assessCustoms>[0]) },
  { name: "slots", record: { id: "x", day: 0, startMinute: 0, endMinute: 1, offsetMinutes: 0, capacity: 1 }, run: a => tour.planSlots(a as Parameters<typeof tour.planSlots>[0], []) },
  { name: "fuel", record: { id: "x", distanceKm: 1, terrain: "flat", temperatureC: 0, loadKg: 0 }, run: a => tour.priceFuel(a as Parameters<typeof tour.priceFuel>[0], 1) },
  { name: "inventory", record: { id: "x", sku: "s", quantity: 0, expiresDay: null }, run: a => tour.allocateInventory(a as Parameters<typeof tour.allocateInventory>[0], [], 0) },
  { name: "route", record: { id: "x", x: 0, y: 0, opensAt: 0, closesAt: 0, serviceMinutes: 0 }, run: a => tour.planRoute(a as Parameters<typeof tour.planRoute>[0], 0, 0, 0) },
  { name: "invoice", record: { id: "x", quantity: 1, unitCents: 0, discountPercent: 0, taxPercent: 0 }, run: a => tour.makeInvoice(a as Parameters<typeof tour.makeInvoice>[0]) },
  { name: "packing", record: { id: "x", weightGrams: 1, volumeCm3: 1, priority: 0 }, run: a => tour.packGifts(a as Parameters<typeof tour.packGifts>[0], []) },
  { name: "weather", record: { id: "x", windKph: 0, gustKph: 0, visibilityMeters: 0, temperatureC: 0, freezingRain: false }, run: a => tour.assessWeather(a as Parameters<typeof tour.assessWeather>[0]) },
  { name: "staffing", record: { id: "x", skills: ["s"], availableFrom: 0, availableUntil: 1, maxMinutes: 1 }, run: a => tour.staffShifts(a as Parameters<typeof tour.staffShifts>[0], []) },
  { name: "returns", record: { id: "x", quantity: 1, unitCents: 0, refundable: true }, run: a => tour.processReturns(a as Parameters<typeof tour.processReturns>[0], []) },
  { name: "messages", record: { id: "x", text: "a", priority: 0, urgent: false }, run: a => tour.planMessages(a as Parameters<typeof tour.planMessages>[0], 1, 1) },
  { name: "seals", record: { id: "x", serial: "A", declaredChecksum: 65, issuedDay: 0, expiresDay: 1 }, run: a => tour.inspectSeals(a as Parameters<typeof tour.inspectSeals>[0], 0) },
  { name: "permits", record: { id: "x", zone: "z", beginsDay: 0, endsDay: 0, entries: 0 }, run: a => tour.assignPermits(a as Parameters<typeof tour.assignPermits>[0], []) },
  { name: "reservations", record: { id: "x", capacity: 0, opensAt: 0, closesAt: 1 }, run: a => tour.reserveRest(a as Parameters<typeof tour.reserveRest>[0], []) },
  { name: "cooling", record: { id: "x", minute: 0, temperatureC: 0 }, run: a => tour.monitorCooling(a as Parameters<typeof tour.monitorCooling>[0], 0, 0, 1) },
  { name: "vouchers", record: { id: "x", percent: 0, limitCents: 0, startsDay: 0, endsDay: 0, uses: 0 }, run: a => tour.applyVouchers(a as Parameters<typeof tour.applyVouchers>[0], []) },
  { name: "charging", record: { id: "x", consumption: 0, chargeAfter: 0 }, run: a => tour.simulateBattery(a as Parameters<typeof tour.simulateBattery>[0], 1, 1) },
  { name: "maintenance", record: { id: "x", intervalKm: 1, sinceServiceKm: 0, mandatory: true }, run: a => tour.inspectMaintenance(a as Parameters<typeof tour.inspectMaintenance>[0], 0) },
  { name: "tolls", record: { id: "x", day: 0, amountCents: 0, exempt: false }, run: a => tour.calculateTolls(a as Parameters<typeof tour.calculateTolls>[0], 0) },
  { name: "emissions", record: { id: "x", distanceKm: 0, gramsPerKm: 0, passengers: 1 }, run: a => tour.calculateEmissions(a as Parameters<typeof tour.calculateEmissions>[0]) },
  { name: "rations", record: { id: "x", quantity: 1, minimum: 1, priority: 0 }, run: a => tour.allocateRations(a as Parameters<typeof tour.allocateRations>[0], 1) },
  { name: "beacons", record: { id: "x", beacon: "b", minute: 0, signal: 0 }, run: a => tour.assessBeacons(a as Parameters<typeof tour.assessBeacons>[0], 0, 0, 0) },
  { name: "awards", record: { id: "x", points: 0, penalty: 0, eligible: true }, run: a => tour.rankAwards(a as Parameters<typeof tour.rankAwards>[0], 1) },
  { name: "delays", record: { id: "x", delayMinutes: 0, recoveredMinutes: 0 }, run: a => tour.calculateDelays(a as Parameters<typeof tour.calculateDelays>[0], 0) },
];

describe.each(cases)("$name : validation commune", ({ record, run }) => {
  it("valide avant de détecter les doublons, même pour un tableau creux", () => {
    expect(run([record])).toMatchObject({ ok: true });
    expect(run([record, record])).toEqual({ ok: false, code: "DUPLICATE_ID" });
    expect(run([record, record, null])).toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(run(new Array(1))).toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(run([{ ...record, id: " x" }])).toEqual({ ok: false, code: "INVALID_INPUT" });
  });
  it("ne modifie pas ses entrées", () => {
    const frozen = Object.freeze({ ...record, ...("skills" in record ? { skills: Object.freeze(["s"]) } : {}) });
    expect(run(Object.freeze([frozen]) as unknown as unknown[])).toMatchObject({ ok: true });
  });
});
