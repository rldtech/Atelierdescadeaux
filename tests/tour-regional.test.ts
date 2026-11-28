import { describe, expect, it } from "vitest";
import { assignPermits, reserveRest, monitorCooling, applyVouchers, simulateBattery, inspectMaintenance, calculateTolls, calculateEmissions, allocateRations, assessBeacons, rankAwards, calculateDelays, assessCustoms, planSlots } from "../src/tour";

describe("autres ateliers régionaux", () => {
  it("choisit le permis expirant en premier et conserve les ids inter-tableaux", () => {
    expect(assignPermits([{ id: "b", zone: "z", beginsDay: 0, endsDay: 2, entries: 1 }, { id: "a", zone: "z", beginsDay: 0, endsDay: 1, entries: 1 }], [{ id: "a", zone: "z", day: 1 }, { id: "c", zone: "z", day: 1 }, { id: "d", zone: "z", day: 1 }])).toEqual({ ok: true, value: { crossings: [{ crossingId: "a", permitId: "a" }, { crossingId: "c", permitId: "b" }], rejected: ["d"], remaining: [{ permitId: "b", entries: 0 }, { permitId: "a", entries: 0 }] } });
  });
  it("calcule la capacité simultanée et accepte les séjours adjacents", () => {
    const stations = [{ id: "s", capacity: 4, opensAt: 0, closesAt: 20 }];
    const requests = [{ id: "a", start: 0, end: 5, partySize: 2, priority: 3 }, { id: "b", start: 5, end: 10, partySize: 2, priority: 2 }, { id: "c", start: 0, end: 10, partySize: 2, priority: 1 }, { id: "d", start: 4, end: 6, partySize: 1, priority: 0 }];
    expect(reserveRest(stations, requests)).toEqual({ ok: true, value: { reservations: [{ requestId: "a", stationId: "s" }, { requestId: "b", stationId: "s" }, { requestId: "c", stationId: "s" }], rejected: ["d"] } });
  });
  it("détecte les lectures successives hors plage, triées par minute et id", () => {
    expect(monitorCooling([{ id: "b", minute: 0, temperatureC: 5 }, { id: "a", minute: 0, temperatureC: -1 }, { id: "c", minute: 1, temperatureC: 0 }], 0, 4, 2)).toEqual({ ok: true, value: { samples: [{ id: "a", outside: true, consecutive: 1, alert: false }, { id: "b", outside: true, consecutive: 2, alert: true }, { id: "c", outside: false, consecutive: 0, alert: false }], firstAlertId: "b" } });
  });
  it("utilise le bon à remise positive maximale", () => {
    expect(applyVouchers([{ id: "b", percent: 50, limitCents: 20, startsDay: 1, endsDay: 1, uses: 1 }, { id: "a", percent: 20, limitCents: 100, startsDay: 1, endsDay: 1, uses: 1 }], [{ id: "a", amountCents: 100, day: 1 }, { id: "b", amountCents: 0, day: 1 }, { id: "c", amountCents: 100, day: 1 }])).toEqual({ ok: true, value: { orders: [{ id: "a", voucherId: "a", discountCents: 20 }, { id: "b", voucherId: null, discountCents: 0 }, { id: "c", voucherId: "b", discountCents: 20 }], totalDiscountCents: 40, remaining: [{ id: "b", uses: 0 }, { id: "a", uses: 0 }] } });
  });
  it("arrête la batterie avant un trajet impossible", () => {
    expect(simulateBattery([{ id: "a", consumption: 2, chargeAfter: 9 }, { id: "b", consumption: 6, chargeAfter: 0 }], 5, 3)).toEqual({ ok: true, value: { completed: [{ id: "a", before: 3, after: 5 }], stoppedAt: "b", finalCharge: 5 } });
  });
  it("évalue les seuils de maintenance", () => {
    expect(inspectMaintenance([{ id: "a", intervalKm: 10, sinceServiceKm: 10, mandatory: true }, { id: "b", intervalKm: 10, sinceServiceKm: 11, mandatory: false }], 0)).toEqual({ ok: true, value: { parts: [{ id: "a", remainingKm: 0, status: "ok" }, { id: "b", remainingKm: 0, status: "overdue" }], departureAllowed: true } });
  });
  it("plafonne les péages indépendamment par jour", () => {
    expect(calculateTolls([{ id: "a", day: 1, amountCents: 8, exempt: false }, { id: "b", day: 1, amountCents: 9, exempt: true }, { id: "c", day: 1, amountCents: 8, exempt: false }, { id: "d", day: 2, amountCents: 8, exempt: false }], 10)).toEqual({ ok: true, value: { passages: [{ id: "a", chargedCents: 8 }, { id: "b", chargedCents: 0 }, { id: "c", chargedCents: 2 }, { id: "d", chargedCents: 8 }], totalCents: 18 } });
  });
  it("totalise les émissions brutes et arrondit par personne", () => {
    expect(calculateEmissions([{ id: "a", distanceKm: 2, gramsPerKm: 5, passengers: 3 }])).toEqual({ ok: true, value: { legs: [{ id: "a", grossGrams: 10, perPersonGrams: 4 }], grossGrams: 10 } });
    expect(calculateEmissions([{ id: "a", distanceKm: 100000, gramsPerKm: 10001, passengers: 1 }])).toEqual({ ok: false, code: "LIMIT_EXCEEDED" });
  });
  it("rejette les rations sous le minimum et sert partiellement", () => {
    expect(allocateRations([{ id: "a", quantity: 5, minimum: 5, priority: 2 }, { id: "b", quantity: 5, minimum: 2, priority: 1 }], 3)).toEqual({ ok: true, value: { fulfilled: [{ id: "b", quantity: 3 }], rejected: ["a"], remaining: 0 } });
  });
  it("retient la dernière lecture avec départage et priorité stale", () => {
    expect(assessBeacons([{ id: "b", beacon: "z", minute: 5, signal: 99 }, { id: "a", beacon: "z", minute: 5, signal: 0 }, { id: "c", beacon: "a", minute: 10, signal: 4 }], 10, 4, 5)).toEqual({ ok: true, value: { beacons: [{ beacon: "a", latestId: "c", age: 0, status: "weak" }, { beacon: "z", latestId: "a", age: 5, status: "stale" }] } });
  });
  it("classe les seuls participants éligibles", () => {
    expect(rankAwards([{ id: "b", points: 2, penalty: 1, eligible: true }, { id: "a", points: 1, penalty: 0, eligible: true }, { id: "c", points: 100, penalty: 0, eligible: false }], 1)).toEqual({ ok: true, value: { winners: [{ id: "a", score: 1, rank: 1 }], excluded: ["c"] } });
  });
  it("retient les retards après récupération", () => {
    expect(calculateDelays([{ id: "a", delayMinutes: 10, recoveredMinutes: 8 }, { id: "b", delayMinutes: 0, recoveredMinutes: 10 }], 5)).toEqual({ ok: true, value: { events: [{ id: "a", delayMinutes: 7 }, { id: "b", delayMinutes: 0 }], finalDelayMinutes: 0, peakDelayMinutes: 7 } });
    expect(calculateDelays(Array.from({ length: 1001 }, (_, i) => ({ id: String(i), delayMinutes: 1000000, recoveredMinutes: 0 })), 0)).toEqual({ ok: false, code: "LIMIT_EXCEEDED" });
  });
  it("privilégie une entrée invalide aux doublons et rejette les tableaux creux", () => {
    const p = { id: "x", zone: "domestic" as const, category: "gift" as const, valueCents: 0, weightGrams: 1 };
    expect(assessCustoms([p, p, { ...p, id: "bad", weightGrams: 0 }])).toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(assessCustoms([p, p])).toEqual({ ok: false, code: "DUPLICATE_ID" });
    expect(assessCustoms(new Array(1))).toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(planSlots([], new Array(1))).toEqual({ ok: false, code: "INVALID_INPUT" });
  });
});
