import { describe, expect, it } from "vitest";
import {
  assessCustoms, planSlots, assignPermits, reserveRest, priceFuel,
  allocateInventory, planRoute, makeInvoice, monitorCooling, applyVouchers,
  simulateBattery, inspectMaintenance,
} from "../src/tour";

describe("ateliers E-M", () => {
  it("calcule la douane par colis avec exonération, arrondi et inspection", () => {
    expect(assessCustoms([
      { id: "gift", zone: "international", category: "gift", valueCents: 5000, weightGrams: 1 },
      { id: "food", zone: "regional", category: "food", valueCents: 101, weightGrams: 10001 },
      { id: "toy", zone: "international", category: "toy", valueCents: 20001, weightGrams: 1 },
    ])).toEqual({ ok: true, value: { lines: [
      { id: "gift", dutyCents: 0, inspection: false },
      { id: "food", dutyCents: 9, inspection: true },
      { id: "toy", dutyCents: 2601, inspection: true },
    ], totalDutyCents: 2610 } });
    const parcels = Array.from({ length: 67 }, (_, i) => ({ id: String(i), zone: "international" as const, category: "food" as const, valueCents: 1_000_000, weightGrams: 1 }));
    expect(assessCustoms(parcels)).toEqual({ ok: false, code: "LIMIT_EXCEEDED" });
  });

  it("choisit le premier créneau UTC, départage par id et consomme la capacité", () => {
    const windows = [
      { id: "b", day: 1, startMinute: 60, endMinute: 120, offsetMinutes: 60, capacity: 1 },
      { id: "a", day: 1, startMinute: 0, endMinute: 60, offsetMinutes: 0, capacity: 1 },
    ];
    const requests = [
      { id: "1", earliestUtc: 1440, latestUtc: 1500, durationMinutes: 60 },
      { id: "2", earliestUtc: 1440, latestUtc: 1500, durationMinutes: 60 },
      { id: "3", earliestUtc: 1440, latestUtc: 1500, durationMinutes: 60 },
    ];
    expect(planSlots(windows, requests)).toEqual({ ok: true, value: { assignments: [
      { requestId: "1", windowId: "a", startUtc: 1440 },
      { requestId: "2", windowId: "b", startUtc: 1440 },
    ], unassigned: ["3"] } });
  });

  it("utilise les autorisations inclusives qui expirent le plus tôt", () => {
    const permits = [
      { id: "b", zone: "x", beginsDay: 1, endsDay: 2, entries: 1 },
      { id: "a", zone: "x", beginsDay: 1, endsDay: 2, entries: 1 },
    ];
    expect(assignPermits(permits, [
      { id: "a", zone: "x", day: 2 }, { id: "2", zone: "x", day: 2 }, { id: "3", zone: "x", day: 2 },
    ])).toEqual({ ok: true, value: { crossings: [
      { crossingId: "a", permitId: "a" }, { crossingId: "2", permitId: "b" },
    ], rejected: ["3"], remaining: [{ permitId: "b", entries: 0 }, { permitId: "a", entries: 0 }] } });
  });

  it("vérifie la capacité des relais à tout instant sans additionner les séjours adjacents", () => {
    const stations = [{ id: "s", capacity: 3, opensAt: 0, closesAt: 20 }];
    const requests = [
      { id: "first", start: 0, end: 5, partySize: 2, priority: 3 },
      { id: "second", start: 5, end: 10, partySize: 2, priority: 2 },
      { id: "spans", start: 0, end: 10, partySize: 1, priority: 1 },
      { id: "overflow", start: 4, end: 6, partySize: 1, priority: 0 },
      { id: "adjacent", start: 10, end: 20, partySize: 3, priority: -1 },
    ];
    expect(reserveRest(stations, requests)).toEqual({ ok: true, value: { reservations: [
      { requestId: "first", stationId: "s" }, { requestId: "second", stationId: "s" },
      { requestId: "spans", stationId: "s" }, { requestId: "adjacent", stationId: "s" },
    ], rejected: ["overflow"] } });
  });

  it("arrondit le carburant par trajet et limite les totaux", () => {
    expect(priceFuel([
      { id: "a", distanceKm: 1, loadKg: 0, terrain: "flat", temperatureC: 0 },
      { id: "b", distanceKm: 2, loadKg: 1, terrain: "mountains", temperatureC: -1 },
    ], 7)).toEqual({ ok: true, value: { legs: [
      { id: "a", units: 1, costCents: 7 }, { id: "b", units: 2, costCents: 14 },
    ], totalUnits: 3, totalCostCents: 21 } });
    expect(priceFuel([{ id: "x", distanceKm: 10000, loadKg: 10000, terrain: "mountains", temperatureC: -1 }], 100000)).toEqual({ ok: false, code: "LIMIT_EXCEEDED" });
  });

  it("alloue par priorité et péremption, conserve les lots expirés et signale les manques", () => {
    const lots = [
      { id: "late", sku: "x", quantity: 3, expiresDay: null },
      { id: "expired", sku: "x", quantity: 9, expiresDay: 4 },
      { id: "b", sku: "x", quantity: 2, expiresDay: 5 },
      { id: "a", sku: "x", quantity: 1, expiresDay: 5 },
    ];
    const orders = [
      { id: "low", sku: "x", quantity: 3, priority: 0 },
      { id: "high", sku: "x", quantity: 4, priority: 1 },
    ];
    const before = structuredClone({ lots, orders });
    expect(allocateInventory(lots, orders, 5)).toEqual({ ok: true, value: {
      allocations: [
        { orderId: "high", lotId: "a", quantity: 1 }, { orderId: "high", lotId: "b", quantity: 2 },
        { orderId: "high", lotId: "late", quantity: 1 }, { orderId: "low", lotId: "late", quantity: 2 },
      ], shortages: [{ orderId: "low", quantity: 1 }],
      remaining: [{ lotId: "late", quantity: 0 }, { lotId: "expired", quantity: 9 }, { lotId: "b", quantity: 0 }, { lotId: "a", quantity: 0 }],
    } });
    expect({ lots, orders }).toEqual(before);
  });

  it("planifie les arrêts réalisables par début, distance et id", () => {
    expect(planRoute([
      { id: "z", x: 2, y: 0, serviceMinutes: 1, opensAt: 5, closesAt: 6 },
      { id: "a", x: 1, y: 0, serviceMinutes: 1, opensAt: 5, closesAt: 6 },
      { id: "skip", x: 100, y: 0, serviceMinutes: 0, opensAt: 0, closesAt: 10 },
    ], 0, 0, 0)).toEqual({ ok: true, value: {
      visits: [{ id: "a", arrival: 1, start: 5, departure: 6 }],
      skipped: ["skip", "z"], finishAt: 6, distance: 1,
    } });
  });

  it("arrondit remise et taxe par ligne, et respecte la limite inclusive", () => {
    expect(makeInvoice([
      { id: "a", quantity: 1, unitCents: 5, discountPercent: 10, taxPercent: 50 },
      { id: "b", quantity: 1, unitCents: 1, discountPercent: 0, taxPercent: 50 },
    ])).toEqual({ ok: true, value: { lines: [
      { id: "a", netCents: 4, taxCents: 2, totalCents: 6 },
      { id: "b", netCents: 1, taxCents: 1, totalCents: 2 },
    ], netCents: 5, taxCents: 3, totalCents: 8 } });
    const item = { id: "a", quantity: 1000, unitCents: 1_000_000, discountPercent: 0, taxPercent: 0 };
    expect(makeInvoice([item]).ok).toBe(true);
    expect(makeInvoice([item, { ...item, id: "b" }])).toEqual({ ok: false, code: "LIMIT_EXCEEDED" });
  });

  it("ordonne les lectures et remet à zéro le compteur dans la plage", () => {
    expect(monitorCooling([
      { id: "b", minute: 1, temperatureC: 6 }, { id: "a", minute: 1, temperatureC: -1 },
      { id: "c", minute: 2, temperatureC: 5 }, { id: "d", minute: 3, temperatureC: 6 },
    ], 0, 5, 2)).toEqual({ ok: true, value: { samples: [
      { id: "a", outside: true, consecutive: 1, alert: false },
      { id: "b", outside: true, consecutive: 2, alert: true },
      { id: "c", outside: false, consecutive: 0, alert: false },
      { id: "d", outside: true, consecutive: 1, alert: false },
    ], firstAlertId: "b" } });
  });

  it("choisit la meilleure remise positive puis le plus petit id", () => {
    const vouchers = [
      { id: "b", percent: 50, limitCents: 10, startsDay: 1, endsDay: 2, uses: 1 },
      { id: "a", percent: 20, limitCents: 100, startsDay: 1, endsDay: 2, uses: 1 },
    ];
    expect(applyVouchers(vouchers, [
      { id: "1", amountCents: 50, day: 1 }, { id: "2", amountCents: 50, day: 2 },
      { id: "3", amountCents: 0, day: 2 },
    ])).toEqual({ ok: true, value: { orders: [
      { id: "1", voucherId: "a", discountCents: 10 }, { id: "2", voucherId: "b", discountCents: 10 },
      { id: "3", voucherId: null, discountCents: 0 },
    ], totalDiscountCents: 20, remaining: [{ id: "b", uses: 0 }, { id: "a", uses: 0 }] } });
  });

  it("limite la recharge puis s'arrête avant le trajet impossible", () => {
    expect(simulateBattery([
      { id: "a", consumption: 2, chargeAfter: 10 }, { id: "b", consumption: 6, chargeAfter: 0 },
      { id: "c", consumption: 0, chargeAfter: 0 },
    ], 5, 3)).toEqual({ ok: true, value: { completed: [{ id: "a", before: 3, after: 5 }], stoppedAt: "b", finalCharge: 5 } });
  });

  it("distingue échéance stricte, retard et pièce facultative", () => {
    expect(inspectMaintenance([
      { id: "a", intervalKm: 10, sinceServiceKm: 8, mandatory: true },
      { id: "b", intervalKm: 10, sinceServiceKm: 11, mandatory: false },
    ], 2)).toEqual({ ok: true, value: { parts: [
      { id: "a", remainingKm: 2, status: "ok" }, { id: "b", remainingKm: 0, status: "overdue" },
    ], departureAllowed: true } });
    expect(inspectMaintenance([{ id: "a", intervalKm: 10, sinceServiceKm: 10, mandatory: true }], 1))
      .toEqual({ ok: true, value: { parts: [{ id: "a", remainingKm: 0, status: "due" }], departureAllowed: false } });
  });
});

describe("validation commune", () => {
  const cases: { name: string; run: (...args: unknown[]) => unknown; args: unknown[]; bad: object; second?: object; validSecond?: object }[] = [
    { name: "customs", run: assessCustoms as (...args: unknown[]) => unknown,
      args: [[{ id: "x", zone: "domestic", category: "gift", valueCents: 0, weightGrams: 1 }]], bad: { id: " bad", zone: "domestic", category: "gift", valueCents: 0, weightGrams: 1 } },
    { name: "slots", run: planSlots as (...args: unknown[]) => unknown,
      args: [[{ id: "x", day: 0, startMinute: 0, endMinute: 1, offsetMinutes: 0, capacity: 1 }], []],
      bad: { id: "bad", day: 0, startMinute: 1, endMinute: 1, offsetMinutes: 0, capacity: 1 },
      second: { id: "bad", earliestUtc: 0, latestUtc: 1, durationMinutes: 0 },
      validSecond: { id: "x", earliestUtc: 0, latestUtc: 1, durationMinutes: 1 } },
    { name: "permits", run: assignPermits as (...args: unknown[]) => unknown,
      args: [[{ id: "x", zone: "z", beginsDay: 0, endsDay: 0, entries: 1 }], []],
      bad: { id: "bad", zone: "", beginsDay: 0, endsDay: 0, entries: 1 },
      second: { id: "bad", zone: " z", day: 0 }, validSecond: { id: "x", zone: "z", day: 0 } },
    { name: "reservations", run: reserveRest as (...args: unknown[]) => unknown,
      args: [[{ id: "x", capacity: 1, opensAt: 0, closesAt: 1 }], []],
      bad: { id: "bad", capacity: 1, opensAt: 0, closesAt: 0 },
      second: { id: "bad", start: 0, end: 1, partySize: 0, priority: 0 },
      validSecond: { id: "x", start: 0, end: 1, partySize: 1, priority: 0 } },
    { name: "fuel", run: priceFuel as (...args: unknown[]) => unknown,
      args: [[{ id: "x", distanceKm: 1, loadKg: 0, terrain: "flat", temperatureC: 0 }], 1],
      bad: { id: "bad", distanceKm: 1, loadKg: 0, terrain: "FLAT", temperatureC: 0 } },
    { name: "inventory", run: allocateInventory as (...args: unknown[]) => unknown,
      args: [[{ id: "x", sku: "s", quantity: 0, expiresDay: null }], [], 0],
      bad: { id: "bad", sku: "s", quantity: 0 },
      second: { id: "bad", sku: "s", quantity: 1.5, priority: 0 },
      validSecond: { id: "x", sku: "s", quantity: 1, priority: 0 } },
    { name: "route", run: planRoute as (...args: unknown[]) => unknown,
      args: [[{ id: "x", x: 0, y: 0, serviceMinutes: 0, opensAt: 0, closesAt: 0 }], 0, 0, 0],
      bad: { id: "bad", x: NaN, y: 0, serviceMinutes: 0, opensAt: 0, closesAt: 0 } },
    { name: "invoice", run: makeInvoice as (...args: unknown[]) => unknown,
      args: [[{ id: "x", quantity: 1, unitCents: 0, discountPercent: 0, taxPercent: 0 }]],
      bad: { id: "bad", quantity: 1, unitCents: 0, discountPercent: 101, taxPercent: 0 } },
    { name: "cooling", run: monitorCooling as (...args: unknown[]) => unknown,
      args: [[{ id: "x", minute: 0, temperatureC: 0 }], 0, 1, 1],
      bad: { id: "bad", minute: -1, temperatureC: 0 } },
    { name: "vouchers", run: applyVouchers as (...args: unknown[]) => unknown,
      args: [[{ id: "x", percent: 0, limitCents: 0, startsDay: 0, endsDay: 0, uses: 0 }], []],
      bad: { id: "bad", percent: 0, limitCents: 0, startsDay: 1, endsDay: 0, uses: 0 },
      second: { id: "bad", amountCents: -1, day: 0 }, validSecond: { id: "x", amountCents: 0, day: 0 } },
    { name: "charging", run: simulateBattery as (...args: unknown[]) => unknown,
      args: [[{ id: "x", consumption: 0, chargeAfter: 0 }], 0, 0],
      bad: { id: "bad", consumption: 0, chargeAfter: Infinity } },
    { name: "maintenance", run: inspectMaintenance as (...args: unknown[]) => unknown,
      args: [[{ id: "x", intervalKm: 1, sinceServiceKm: 0, mandatory: true }], 0],
      bad: { id: "bad", intervalKm: 1, sinceServiceKm: 0, mandatory: "true" } },
  ];

  it.each(cases)("$name valide les entrées avant les doublons", ({ run, args, bad, second, validSecond }) => {
    const first = args[0] as unknown[];
    expect(run(null, ...args.slice(1))).toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(run([undefined], ...args.slice(1))).toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(run([...first, ...first], ...args.slice(1))).toEqual({ ok: false, code: "DUPLICATE_ID" });
    expect(run([...first, ...first, bad], ...args.slice(1))).toEqual({ ok: false, code: "INVALID_INPUT" });
    if (second) {
      expect(run([...first, ...first], [second], ...args.slice(2))).toEqual({ ok: false, code: "INVALID_INPUT" });
      expect(run(first, [second, second], ...args.slice(2))).toEqual({ ok: false, code: "INVALID_INPUT" });
      expect(run(first, null, ...args.slice(2))).toEqual({ ok: false, code: "INVALID_INPUT" });
      expect(run(first, [validSecond, validSecond], ...args.slice(2))).toEqual({ ok: false, code: "DUPLICATE_ID" });
      expect(run(first, [validSecond], ...args.slice(2))).toMatchObject({ ok: true });
    }
  });

  it.each(cases)("$name ne modifie pas ses entrées et reste déterministe", ({ run, args, validSecond }) => {
    const frozenArgs = structuredClone(args);
    if (validSecond) frozenArgs[1] = [structuredClone(validSecond)];
    const freeze = (value: unknown): void => {
      if (value !== null && typeof value === "object") {
        Object.values(value).forEach(freeze);
        Object.freeze(value);
      }
    };
    freeze(frozenArgs);
    const result = run(...frozenArgs);
    expect(result).toMatchObject({ ok: true });
    expect(run(...frozenArgs)).toEqual(result);
  });

  it("contrôle les arguments scalaires et les tableaux creux", () => {
    expect(priceFuel([], -1)).toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(allocateInventory([], [], 100001)).toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(planRoute([], 1001, 0, 0)).toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(monitorCooling([], 1, 0, 1)).toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(simulateBattery([], 1, 2)).toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(inspectMaintenance([], -1)).toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(assessCustoms(new Array(1))).toEqual({ ok: false, code: "INVALID_INPUT" });
  });

  it("valide également les éléments après l'arrêt de la batterie", () => {
    expect(simulateBattery([
      { id: "a", consumption: 1, chargeAfter: 0 },
      { id: "b", consumption: -1, chargeAfter: 0 },
    ], 0, 0)).toEqual({ ok: false, code: "INVALID_INPUT" });
  });

  it("applique la limite de remises après les autres erreurs", () => {
    const vouchers = [
      { id: "a", percent: 100, limitCents: 1_000_000, startsDay: 0, endsDay: 0, uses: 1000 },
      { id: "b", percent: 100, limitCents: 1_000_000, startsDay: 0, endsDay: 0, uses: 1 },
    ];
    const orders = Array.from({ length: 1001 }, (_, i) => ({ id: String(i), amountCents: 1_000_000, day: 0 }));
    expect(applyVouchers(vouchers, orders.slice(0, 1000)).ok).toBe(true);
    expect(applyVouchers(vouchers, orders)).toEqual({ ok: false, code: "LIMIT_EXCEEDED" });
    expect(applyVouchers([...vouchers, vouchers[0]!], orders)).toEqual({ ok: false, code: "DUPLICATE_ID" });
  });
});
