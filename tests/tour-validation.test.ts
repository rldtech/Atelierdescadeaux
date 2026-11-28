import { describe, expect, it } from "vitest";
import {
  assessCustoms, planSlots, priceFuel, allocateInventory, planRoute, makeInvoice,
  packGifts, assessWeather, staffShifts, processReturns, planMessages, inspectSeals,
  assignPermits, reserveRest, monitorCooling, applyVouchers, simulateBattery,
  inspectMaintenance, calculateTolls, calculateEmissions, allocateRations,
  assessBeacons, rankAwards, calculateDelays,
} from "../src/tour";

type Invoke = (items: never[]) => unknown;
const cases: { name: string; invoke: Invoke; valid: object }[] = [
  { name: "customs", invoke: a => assessCustoms(a), valid: { id: "x", zone: "domestic", category: "gift", valueCents: 0, weightGrams: 1 } },
  { name: "windows", invoke: a => planSlots(a, []), valid: { id: "x", day: 0, startMinute: 0, endMinute: 1, offsetMinutes: 0, capacity: 1 } },
  { name: "slot requests", invoke: a => planSlots([], a), valid: { id: "x", earliestUtc: 0, latestUtc: 1, durationMinutes: 1 } },
  { name: "fuel", invoke: a => priceFuel(a, 0), valid: { id: "x", distanceKm: 1, terrain: "flat", temperatureC: 0, loadKg: 0 } },
  { name: "lots", invoke: a => allocateInventory(a, [], 0), valid: { id: "x", sku: "s", quantity: 0, expiresDay: null } },
  { name: "stock orders", invoke: a => allocateInventory([], a, 0), valid: { id: "x", sku: "s", quantity: 1, priority: 0 } },
  { name: "route", invoke: a => planRoute(a, 0, 0, 0), valid: { id: "x", x: 0, y: 0, serviceMinutes: 0, opensAt: 0, closesAt: 0 } },
  { name: "invoice", invoke: a => makeInvoice(a), valid: { id: "x", quantity: 1, unitCents: 0, discountPercent: 0, taxPercent: 0 } },
  { name: "gifts", invoke: a => packGifts(a, []), valid: { id: "x", weightGrams: 1, volumeCm3: 1, priority: 0 } },
  { name: "boxes", invoke: a => packGifts([], a), valid: { id: "x", maxWeightGrams: 0, maxVolumeCm3: 0 } },
  { name: "weather", invoke: a => assessWeather(a), valid: { id: "x", windKph: 0, gustKph: 0, visibilityMeters: 0, temperatureC: 0, freezingRain: false } },
  { name: "workers", invoke: a => staffShifts(a, []), valid: { id: "x", skills: ["s"], availableFrom: 0, availableUntil: 1, maxMinutes: 0 } },
  { name: "shifts", invoke: a => staffShifts([], a), valid: { id: "x", skill: "s", start: 0, end: 1 } },
  { name: "sold items", invoke: a => processReturns(a, []), valid: { id: "x", quantity: 1, unitCents: 0, refundable: true } },
  { name: "returns", invoke: a => processReturns([], a), valid: { id: "x", itemId: "s", quantity: 1, daysAfterPurchase: 0 } },
  { name: "messages", invoke: a => planMessages(a, 0, 0), valid: { id: "x", text: "x", priority: 0, urgent: false } },
  { name: "seals", invoke: a => inspectSeals(a, 0), valid: { id: "x", serial: "A", declaredChecksum: 0, issuedDay: 0, expiresDay: 0 } },
  { name: "permits", invoke: a => assignPermits(a, []), valid: { id: "x", zone: "z", beginsDay: 0, endsDay: 0, entries: 0 } },
  { name: "crossings", invoke: a => assignPermits([], a), valid: { id: "x", zone: "z", day: 0 } },
  { name: "stations", invoke: a => reserveRest(a, []), valid: { id: "x", capacity: 0, opensAt: 0, closesAt: 1 } },
  { name: "rest requests", invoke: a => reserveRest([], a), valid: { id: "x", start: 0, end: 1, partySize: 1, priority: 0 } },
  { name: "cooling", invoke: a => monitorCooling(a, 0, 0, 1), valid: { id: "x", minute: 0, temperatureC: 0 } },
  { name: "vouchers", invoke: a => applyVouchers(a, []), valid: { id: "x", percent: 0, limitCents: 0, startsDay: 0, endsDay: 0, uses: 0 } },
  { name: "voucher orders", invoke: a => applyVouchers([], a), valid: { id: "x", amountCents: 0, day: 0 } },
  { name: "charging", invoke: a => simulateBattery(a, 0, 0), valid: { id: "x", consumption: 0, chargeAfter: 0 } },
  { name: "maintenance", invoke: a => inspectMaintenance(a, 0), valid: { id: "x", intervalKm: 1, sinceServiceKm: 0, mandatory: false } },
  { name: "tolls", invoke: a => calculateTolls(a, 0), valid: { id: "x", day: 0, amountCents: 0, exempt: false } },
  { name: "emissions", invoke: a => calculateEmissions(a), valid: { id: "x", distanceKm: 0, gramsPerKm: 0, passengers: 1 } },
  { name: "rations", invoke: a => allocateRations(a, 0), valid: { id: "x", quantity: 1, minimum: 1, priority: 0 } },
  { name: "beacons", invoke: a => assessBeacons(a, 0, 0, 0), valid: { id: "x", beacon: "b", minute: 0, signal: 0 } },
  { name: "awards", invoke: a => rankAwards(a, 0), valid: { id: "x", points: 0, penalty: 0, eligible: true } },
  { name: "delays", invoke: a => calculateDelays(a, 0), valid: { id: "x", delayMinutes: 0, recoveredMinutes: 0 } },
];

describe("validation commune", () => {
  it.each(cases)("$name : vérifie les valeurs avant les doublons, même pour les tableaux creux", ({ invoke, valid }) => {
    const invokeUnknown = (input: unknown) => invoke(input as never[]);
    expect(invokeUnknown(null)).toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(invokeUnknown([valid, valid])).toEqual({ ok: false, code: "DUPLICATE_ID" });
    expect(invokeUnknown([valid, valid, null])).toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(invokeUnknown([valid, valid, { ...valid, id: " x" }])).toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(invokeUnknown(Array(1))).toEqual({ ok: false, code: "INVALID_INPUT" });
    const frozen = Object.freeze([Object.freeze(valid)]);
    expect(invokeUnknown(frozen)).toMatchObject({ ok: true });
  });

  it("valide également les compétences imbriquées", () => {
    const worker = { id: "w", skills: ["x", "x"], availableFrom: 0, availableUntil: 1, maxMinutes: 1 };
    expect(staffShifts([worker], [])).toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(staffShifts([{ ...worker, skills: Array(1) }], [])).toEqual({ ok: false, code: "INVALID_INPUT" });
  });

  it("donne priorité aux valeurs invalides du second tableau sur les doublons du premier", () => {
    const box = { id: "x", maxWeightGrams: 0, maxVolumeCm3: 0 };
    const gift = { id: "g", weightGrams: 1, volumeCm3: 1, priority: 0 };
    expect(packGifts([gift, { ...gift, weightGrams: 0 }], [box, box])).toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(packGifts([{ ...gift, id: "x" }], [box])).toMatchObject({ ok: true });
  });
});

describe("limites et non-mutation", () => {
  it("conserve les entrées imbriquées et l'ordre des tableaux", () => {
    const workers = Object.freeze([Object.freeze({ id: "w", skills: Object.freeze(["s"]), availableFrom: 0, availableUntil: 10, maxMinutes: 10 })]);
    const shifts = Object.freeze([Object.freeze({ id: "s", skill: "s", start: 0, end: 10 })]);
    expect(staffShifts(workers as never[], shifts as never[])).toMatchObject({ ok: true });
    const lots = Object.freeze([Object.freeze({ id: "l", sku: "s", quantity: 1, expiresDay: null })]);
    const orders = Object.freeze([Object.freeze({ id: "o", sku: "s", quantity: 1, priority: 0 })]);
    expect(allocateInventory(lots as never[], orders as never[], 0)).toMatchObject({ ok: true });
    expect(lots[0]?.quantity).toBe(1);
  });

  it("applique les plafonds après la validation et les doublons", () => {
    const maxInvoice = { id: "a", quantity: 1000, unitCents: 1000000, discountPercent: 0, taxPercent: 100 };
    expect(makeInvoice([maxInvoice])).toEqual({ ok: false, code: "LIMIT_EXCEEDED" });
    expect(makeInvoice([maxInvoice, maxInvoice])).toEqual({ ok: false, code: "DUPLICATE_ID" });
    expect(makeInvoice([maxInvoice, maxInvoice, { ...maxInvoice, id: "b", quantity: 0 }])).toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(makeInvoice([{ ...maxInvoice, taxPercent: 0 }])).toMatchObject({ ok: true, value: { totalCents: 1000000000 } });
  });

  it("limite le retard après récupération, pas avant", () => {
    const events = Array.from({ length: 1001 }, (_, i) => ({ id: String(i), delayMinutes: 1000000, recoveredMinutes: 0 }));
    expect(calculateDelays(events, 0)).toEqual({ ok: false, code: "LIMIT_EXCEEDED" });
    events[1000]!.recoveredMinutes = 1000000;
    expect(calculateDelays(events, 0)).toMatchObject({ ok: true, value: { peakDelayMinutes: 1000000000, finalDelayMinutes: 1000000000 } });
  });

  it("applique les plafonds de douane, carburant, remboursements, bons et péages", () => {
    const parcels = Array.from({ length: 67 }, (_, i) => ({ id: String(i), zone: "international" as const, category: "food" as const, valueCents: 1000000, weightGrams: 1 }));
    expect(assessCustoms(parcels)).toEqual({ ok: false, code: "LIMIT_EXCEEDED" });
    expect(priceFuel([{ id: "x", distanceKm: 10000, loadKg: 10000, terrain: "mountains", temperatureC: -1 }], 100000)).toEqual({ ok: false, code: "LIMIT_EXCEEDED" });
    expect(processReturns(
      [{ id: "a", quantity: 1000, unitCents: 1000000, refundable: true }, { id: "b", quantity: 1, unitCents: 1, refundable: true }],
      [{ id: "a", itemId: "a", quantity: 1000, daysAfterPurchase: 0 }, { id: "b", itemId: "b", quantity: 1, daysAfterPurchase: 0 }],
    )).toEqual({ ok: false, code: "LIMIT_EXCEEDED" });
    const orders = Array.from({ length: 1001 }, (_, i) => ({ id: String(i), amountCents: 1000000, day: 0 }));
    const vouchers = [{ id: "a", percent: 100, limitCents: 1000000, startsDay: 0, endsDay: 0, uses: 1000 }, { id: "b", percent: 100, limitCents: 1000000, startsDay: 0, endsDay: 0, uses: 1 }];
    expect(applyVouchers(vouchers, orders)).toEqual({ ok: false, code: "LIMIT_EXCEEDED" });
    const passages = Array.from({ length: 1001 }, (_, i) => ({ id: String(i), day: i, amountCents: 1000000, exempt: false }));
    expect(calculateTolls(passages, 1000000)).toEqual({ ok: false, code: "LIMIT_EXCEEDED" });
  });
});
