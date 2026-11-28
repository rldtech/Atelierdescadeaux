import { describe, expect, it } from "vitest";
import { assignPermits, reserveRest, monitorCooling, applyVouchers, simulateBattery, inspectMaintenance, calculateTolls, calculateEmissions, allocateRations, assessBeacons, rankAwards, calculateDelays } from "../src/tour";

describe("tour: autres ateliers", () => {
  it("utilise les autorisations qui expirent le plus tôt", () => {
    expect(assignPermits([{ id: "b", zone: "X", beginsDay: 0, endsDay: 10, entries: 1 }, { id: "a", zone: "X", beginsDay: 0, endsDay: 10, entries: 1 }],
      ["a", "b", "c"].map(id => ({ id, zone: "X", day: 10 }))))
      .toEqual({ ok: true, value: { crossings: [{ crossingId: "a", permitId: "a" }, { crossingId: "b", permitId: "b" }], rejected: ["c"], remaining: [{ permitId: "b", entries: 0 }, { permitId: "a", entries: 0 }] } });
  });

  it("calcule l'occupation maximale plutôt que la somme des séjours partiels", () => {
    const stations = [{ id: "a", capacity: 4, opensAt: 0, closesAt: 30 }];
    const requests = [
      { id: "a", start: 0, end: 10, partySize: 2, priority: 3 },
      { id: "b", start: 10, end: 20, partySize: 2, priority: 2 },
      { id: "c", start: 5, end: 15, partySize: 2, priority: 1 },
      { id: "d", start: 9, end: 11, partySize: 1, priority: 0 },
    ];
    expect(reserveRest(stations, requests)).toEqual({ ok: true, value: { reservations: [{ requestId: "a", stationId: "a" }, { requestId: "b", stationId: "a" }, { requestId: "c", stationId: "a" }], rejected: ["d"] } });
  });

  it("compte les lectures hors plage dans l'ordre et réinitialise", () => {
    expect(monitorCooling([{ id: "b", minute: 1, temperatureC: -1 }, { id: "a", minute: 1, temperatureC: 5 }, { id: "c", minute: 2, temperatureC: 6 }, { id: "d", minute: 3, temperatureC: 0 }], 0, 5, 2))
      .toEqual({ ok: true, value: { samples: [{ id: "a", outside: false, consecutive: 0, alert: false }, { id: "b", outside: true, consecutive: 1, alert: false }, { id: "c", outside: true, consecutive: 2, alert: true }, { id: "d", outside: false, consecutive: 0, alert: false }], firstAlertId: "c" } });
  });

  it("choisit le meilleur bon et ne consomme pas une remise nulle", () => {
    expect(applyVouchers([{ id: "b", percent: 20, limitCents: 15, startsDay: 1, endsDay: 1, uses: 1 }, { id: "a", percent: 10, limitCents: 100, startsDay: 1, endsDay: 1, uses: 1 }],
      [{ id: "zero", amountCents: 0, day: 1 }, { id: "one", amountCents: 100, day: 1 }, { id: "two", amountCents: 100, day: 1 }]))
      .toEqual({ ok: true, value: { orders: [{ id: "zero", voucherId: null, discountCents: 0 }, { id: "one", voucherId: "b", discountCents: 15 }, { id: "two", voucherId: "a", discountCents: 10 }], totalDiscountCents: 25, remaining: [{ id: "b", uses: 0 }, { id: "a", uses: 0 }] } });
  });

  it("arrête la batterie avant un trajet impossible", () => {
    expect(simulateBattery([{ id: "a", consumption: 3, chargeAfter: 20 }, { id: "b", consumption: 11, chargeAfter: 0 }], 10, 5))
      .toEqual({ ok: true, value: { completed: [{ id: "a", before: 5, after: 10 }], stoppedAt: "b", finalCharge: 10 } });
  });

  it("distingue entretien à échéance et en retard", () => {
    expect(inspectMaintenance([{ id: "a", intervalKm: 100, sinceServiceKm: 100, mandatory: true }, { id: "b", intervalKm: 100, sinceServiceKm: 101, mandatory: false }], 0))
      .toEqual({ ok: true, value: { parts: [{ id: "a", remainingKm: 0, status: "ok" }, { id: "b", remainingKm: 0, status: "overdue" }], departureAllowed: true } });
  });

  it("applique les plafonds de péage indépendamment par jour", () => {
    expect(calculateTolls([{ id: "a", day: 1, amountCents: 80, exempt: false }, { id: "b", day: 1, amountCents: 80, exempt: true }, { id: "c", day: 1, amountCents: 80, exempt: false }, { id: "d", day: 2, amountCents: 80, exempt: false }], 100))
      .toEqual({ ok: true, value: { passages: [{ id: "a", chargedCents: 80 }, { id: "b", chargedCents: 0 }, { id: "c", chargedCents: 20 }, { id: "d", chargedCents: 80 }], totalCents: 180 } });
  });

  it("calcule les émissions brutes et individuelles", () => {
    expect(calculateEmissions([{ id: "a", distanceKm: 3, gramsPerKm: 5, passengers: 2 }]))
      .toEqual({ ok: true, value: { legs: [{ id: "a", grossGrams: 15, perPersonGrams: 8 }], grossGrams: 15 } });
    expect(calculateEmissions([{ id: "a", distanceKm: 100000, gramsPerKm: 100000, passengers: 1 }])).toEqual({ ok: false, code: "LIMIT_EXCEEDED" });
  });

  it("refuse une ration sous le minimum sans consommer le stock", () => {
    expect(allocateRations([{ id: "a", quantity: 5, minimum: 5, priority: 2 }, { id: "b", quantity: 4, minimum: 2, priority: 1 }], 3))
      .toEqual({ ok: true, value: { fulfilled: [{ id: "b", quantity: 3 }], rejected: ["a"], remaining: 0 } });
  });

  it("retient la dernière lecture avec départage et priorité au statut périmé", () => {
    expect(assessBeacons([{ id: "z", beacon: "B", minute: 9, signal: 99 }, { id: "a", beacon: "B", minute: 9, signal: 0 }, { id: "c", beacon: "A", minute: 0, signal: 0 }], 10, 1, 50))
      .toEqual({ ok: true, value: { beacons: [{ beacon: "A", latestId: "c", age: 10, status: "stale" }, { beacon: "B", latestId: "a", age: 1, status: "weak" }] } });
  });

  it("classe les candidats éligibles sans exclure ceux au-delà de la limite", () => {
    expect(rankAwards([{ id: "b", points: 10, penalty: 0, eligible: true }, { id: "x", points: 100, penalty: 0, eligible: false }, { id: "a", points: 20, penalty: 10, eligible: true }], 1))
      .toEqual({ ok: true, value: { winners: [{ id: "a", score: 10, rank: 1 }], excluded: ["x"] } });
  });

  it("mesure le pic de retard après récupération", () => {
    expect(calculateDelays([{ id: "a", delayMinutes: 10, recoveredMinutes: 8 }, { id: "b", delayMinutes: 0, recoveredMinutes: 20 }], 5))
      .toEqual({ ok: true, value: { events: [{ id: "a", delayMinutes: 7 }, { id: "b", delayMinutes: 0 }], finalDelayMinutes: 0, peakDelayMinutes: 7 } });
  });
});
