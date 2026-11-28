import { describe, expect, it } from "vitest";
import {
  assessCustoms, planSlots, priceFuel, allocateInventory, planRoute, makeInvoice, packGifts, assessWeather,
  staffShifts, processReturns, planMessages, inspectSeals, assignPermits, reserveRest, monitorCooling,
  applyVouchers, simulateBattery, inspectMaintenance, calculateTolls, calculateEmissions,
  allocateRations, assessBeacons, rankAwards, calculateDelays,
} from "../src/tour";

const cases: { name: string; call: (value: never) => { ok: boolean }; valid: object }[] = [
  { name: "customs", call: v => assessCustoms(v), valid: { id: "x", zone: "domestic", category: "gift", valueCents: 0, weightGrams: 1 } },
  { name: "slots", call: v => planSlots(v, []), valid: { id: "x", day: 0, startMinute: 0, endMinute: 1, offsetMinutes: 0, capacity: 1 } },
  { name: "fuel", call: v => priceFuel(v, 1), valid: { id: "x", distanceKm: 1, loadKg: 0, terrain: "flat", temperatureC: 0 } },
  { name: "inventory", call: v => allocateInventory(v, [], 0), valid: { id: "x", sku: "s", quantity: 0, expiresDay: null } },
  { name: "route", call: v => planRoute(v, 0, 0, 0), valid: { id: "x", x: 0, y: 0, serviceMinutes: 0, opensAt: 0, closesAt: 0 } },
  { name: "invoice", call: v => makeInvoice(v), valid: { id: "x", quantity: 1, unitCents: 0, discountPercent: 0, taxPercent: 0 } },
  { name: "packing", call: v => packGifts(v, []), valid: { id: "x", weightGrams: 1, volumeCm3: 1, priority: 0 } },
  { name: "weather", call: v => assessWeather(v), valid: { id: "x", windKph: 0, gustKph: 0, visibilityMeters: 0, temperatureC: 0, freezingRain: false } },
  { name: "staffing", call: v => staffShifts(v, []), valid: { id: "x", skills: ["s"], availableFrom: 0, availableUntil: 1, maxMinutes: 1 } },
  { name: "returns", call: v => processReturns(v, []), valid: { id: "x", quantity: 1, unitCents: 0, refundable: true } },
  { name: "messages", call: v => planMessages(v, 0, 0), valid: { id: "x", text: "x", priority: 0, urgent: false } },
  { name: "seals", call: v => inspectSeals(v, 0), valid: { id: "x", serial: "A", declaredChecksum: 65, issuedDay: 0, expiresDay: 0 } },
  { name: "permits", call: v => assignPermits(v, []), valid: { id: "x", zone: "s", beginsDay: 0, endsDay: 0, entries: 0 } },
  { name: "reservations", call: v => reserveRest(v, []), valid: { id: "x", capacity: 0, opensAt: 0, closesAt: 1 } },
  { name: "cooling", call: v => monitorCooling(v, 0, 1, 1), valid: { id: "x", minute: 0, temperatureC: 0 } },
  { name: "vouchers", call: v => applyVouchers(v, []), valid: { id: "x", percent: 0, limitCents: 0, startsDay: 0, endsDay: 0, uses: 0 } },
  { name: "charging", call: v => simulateBattery(v, 0, 0), valid: { id: "x", consumption: 0, chargeAfter: 0 } },
  { name: "maintenance", call: v => inspectMaintenance(v, 0), valid: { id: "x", intervalKm: 1, sinceServiceKm: 0, mandatory: false } },
  { name: "tolls", call: v => calculateTolls(v, 0), valid: { id: "x", day: 0, amountCents: 0, exempt: false } },
  { name: "emissions", call: v => calculateEmissions(v), valid: { id: "x", distanceKm: 0, gramsPerKm: 0, passengers: 1 } },
  { name: "rations", call: v => allocateRations(v, 0), valid: { id: "x", quantity: 1, minimum: 1, priority: 0 } },
  { name: "beacons", call: v => assessBeacons(v, 0, 0, 0), valid: { id: "x", beacon: "b", minute: 0, signal: 0 } },
  { name: "awards", call: v => rankAwards(v, 1), valid: { id: "x", points: 0, penalty: 0, eligible: true } },
  { name: "delays", call: v => calculateDelays(v, 0), valid: { id: "x", delayMinutes: 0, recoveredMinutes: 0 } },
];

describe("validation commune des ateliers", () => {
  it.each(cases)("$name valide tout avant de détecter les doublons", ({ call, valid }) => {
    expect(call([valid] as never).ok).toBe(true);
    expect(call(null as never)).toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(call(new Array(1) as never)).toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(call([valid, valid] as never)).toEqual({ ok: false, code: "DUPLICATE_ID" });
    expect(call([valid, valid, null] as never)).toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(call([{ ...valid, id: " x" }] as never)).toEqual({ ok: false, code: "INVALID_INPUT" });
  });

  it("valide également les compétences et les deuxièmes tableaux", () => {
    expect(staffShifts([{ id: "w", skills: new Array(1), availableFrom: 0, availableUntil: 1, maxMinutes: 0 }], [])).toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(staffShifts([{ id: "w", skills: ["s", "s"], availableFrom: 0, availableUntil: 1, maxMinutes: 0 }], [])).toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(assignPermits([], new Array(1))).toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(planSlots([], [null] as never)).toEqual({ ok: false, code: "INVALID_INPUT" });
  });

  it("n'altère pas les tableaux ou leurs éléments gelés", () => {
    const lot = Object.freeze({ id: "x", sku: "s", quantity: 2, expiresDay: null });
    const order = Object.freeze({ id: "o", sku: "s", quantity: 1, priority: 0 });
    expect(allocateInventory(Object.freeze([lot]) as never, Object.freeze([order]) as never, 0).ok).toBe(true);
    const skills = Object.freeze(["s"]);
    const worker = Object.freeze({ id: "w", skills, availableFrom: 0, availableUntil: 10, maxMinutes: 10 });
    expect(staffShifts(Object.freeze([worker]) as never, Object.freeze([{ id: "s", skill: "s", start: 0, end: 1 }]) as never).ok).toBe(true);
    expect(lot.quantity).toBe(2);
  });

  it("contrôle les limites après validation et doublons", () => {
    const item = { id: "x", quantity: 1000, unitCents: 1000000, discountPercent: 0, taxPercent: 100 };
    expect(makeInvoice([item])).toEqual({ ok: false, code: "LIMIT_EXCEEDED" });
    expect(makeInvoice([item, item])).toEqual({ ok: false, code: "DUPLICATE_ID" });
    expect(makeInvoice([item, item, { ...item, id: "bad", quantity: NaN }])).toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(calculateDelays(Array.from({ length: 1001 }, (_, i) => ({ id: String(i), delayMinutes: 1000000, recoveredMinutes: 0 })), 0)).toEqual({ ok: false, code: "LIMIT_EXCEEDED" });
  });

  it("accepte les limites arithmétiques inclusives et rejette leur dépassement", () => {
    const parcels = Array.from({ length: 84 }, (_, i) => ({ id: String(i), zone: "international" as const, category: "gift" as const, valueCents: 1000000, weightGrams: 1 }));
    expect(assessCustoms(parcels.slice(0, 83)).ok).toBe(true);
    expect(assessCustoms(parcels)).toEqual({ ok: false, code: "LIMIT_EXCEEDED" });
    const fuel = { id: "x", distanceKm: 10000, loadKg: 10000, terrain: "mountains" as const, temperatureC: -1 };
    expect(priceFuel([fuel], 100000)).toEqual({ ok: false, code: "LIMIT_EXCEEDED" });
    expect(makeInvoice([{ id: "x", quantity: 1000, unitCents: 1000000, discountPercent: 0, taxPercent: 0 }]).ok).toBe(true);
    const emissions = { id: "x", distanceKm: 10000, gramsPerKm: 100000, passengers: 1 };
    expect(calculateEmissions([emissions]).ok).toBe(true);
    expect(calculateEmissions([emissions, { ...emissions, id: "y", distanceKm: 1 }])).toEqual({ ok: false, code: "LIMIT_EXCEEDED" });
    const delays = Array.from({ length: 1000 }, (_, i) => ({ id: String(i), delayMinutes: 1000000, recoveredMinutes: 0 }));
    expect(calculateDelays(delays, 0).ok).toBe(true);
    expect(calculateDelays([...delays, { id: "next", delayMinutes: 1, recoveredMinutes: 0 }], 0)).toEqual({ ok: false, code: "LIMIT_EXCEEDED" });
  });

  it("autorise les identifiants communs à deux tableaux distincts", () => {
    expect(assignPermits([{ id: "x", zone: "s", beginsDay: 0, endsDay: 0, entries: 1 }], [{ id: "x", zone: "s", day: 0 }]).ok).toBe(true);
    expect(allocateInventory([{ id: "x", sku: "s", quantity: 1, expiresDay: null }], [{ id: "x", sku: "s", quantity: 1, priority: 0 }], 0).ok).toBe(true);
  });
});
