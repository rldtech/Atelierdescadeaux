import { describe, expect, it } from "vitest";
import { assessCustoms, assignPermits, planSlots, reserveRest } from "../src/tour/index.js";
import type { BorderCrossing, BorderPermit, CustomsParcel, DeliveryRequest, DeliveryWindow, RestRequest, RestStation } from "../src/tour/types.js";

describe("assessCustoms", () => {
  it("calculates rounded per-parcel duties, exemptions and inspection boundaries", () => {
    const parcels: CustomsParcel[] = [
      { id: "gift", zone: "international", category: "gift", valueCents: 5000, weightGrams: 1 },
      { id: "gift2", zone: "regional", category: "gift", valueCents: 5001, weightGrams: 1 },
      { id: "food", zone: "domestic", category: "food", valueCents: 101, weightGrams: 10001 },
      { id: "toy", zone: "international", category: "toy", valueCents: 20000, weightGrams: 10000 },
      { id: "other", zone: "international", category: "gift", valueCents: 20001, weightGrams: 1 },
    ];
    expect(assessCustoms(parcels)).toEqual({ ok: true, value: {
      lines: [
        { id: "gift", dutyCents: 0, inspection: false },
        { id: "gift2", dutyCents: 251, inspection: false },
        { id: "food", dutyCents: 4, inspection: true },
        { id: "toy", dutyCents: 2600, inspection: false },
        { id: "other", dutyCents: 2401, inspection: true },
      ],
      totalDutyCents: 5256,
    } });
  });

  it("enforces the inclusive total limit after input and duplicate validation", () => {
    const parcels: CustomsParcel[] = Array.from({ length: 201 }, (_, i) => ({
      id: String(i), zone: "regional", category: "gift", valueCents: 1_000_000, weightGrams: 1,
    }));
    expect(assessCustoms(parcels.slice(0, 200))).toMatchObject({ ok: true, value: { totalDutyCents: 10_000_000 } });
    expect(assessCustoms(parcels)).toEqual({ ok: false, code: "LIMIT_EXCEEDED" });
    expect(assessCustoms([...parcels, parcels[0]!])).toEqual({ ok: false, code: "DUPLICATE_ID" });
    expect(assessCustoms([...parcels, parcels[0]!, { ...parcels[0]!, weightGrams: 0 }])).toEqual({ ok: false, code: "INVALID_INPUT" });
  });
});

describe("planSlots", () => {
  it("converts local times, selects earliest then id, and consumes capacity without blocking overlaps", () => {
    const windows: DeliveryWindow[] = [
      { id: "z", day: 1, startMinute: 60, endMinute: 180, offsetMinutes: 120, capacity: 1 },
      { id: "a", day: 0, startMinute: 1320, endMinute: 1440, offsetMinutes: -60, capacity: 2 },
      { id: "early", day: 0, startMinute: 100, endMinute: 200, offsetMinutes: 0, capacity: 0 },
    ];
    const requests: DeliveryRequest[] = [
      { id: "1", earliestUtc: 1380, latestUtc: 1440, durationMinutes: 60 },
      { id: "2", earliestUtc: 1380, latestUtc: 1440, durationMinutes: 60 },
      { id: "3", earliestUtc: 1380, latestUtc: 1440, durationMinutes: 60 },
      { id: "4", earliestUtc: 1380, latestUtc: 1440, durationMinutes: 61 },
    ];
    expect(planSlots(windows, requests)).toEqual({ ok: true, value: {
      assignments: [
        { requestId: "1", windowId: "a", startUtc: 1380 },
        { requestId: "2", windowId: "a", startUtc: 1380 },
        { requestId: "3", windowId: "z", startUtc: 1380 },
      ],
      unassigned: ["4"],
    } });
  });

  it("allows same id across arrays and checks both arrays before duplicates", () => {
    const w: DeliveryWindow = { id: "same", day: 0, startMinute: 0, endMinute: 1, offsetMinutes: 840, capacity: 1 };
    const r: DeliveryRequest = { id: "same", earliestUtc: -840, latestUtc: -839, durationMinutes: 1 };
    expect(planSlots([w], [r])).toEqual({ ok: true, value: {
      assignments: [{ requestId: "same", windowId: "same", startUtc: -840 }], unassigned: [],
    } });
    expect(planSlots([w, w], [{ ...r, durationMinutes: 0 }])).toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(planSlots([w], [r, r])).toEqual({ ok: false, code: "DUPLICATE_ID" });
  });

  it("chooses an earlier UTC start over a lexicographically smaller window", () => {
    expect(planSlots([
      { id: "a", day: 0, startMinute: 60, endMinute: 100, offsetMinutes: 0, capacity: 1 },
      { id: "z", day: 0, startMinute: 50, endMinute: 100, offsetMinutes: 0, capacity: 1 },
    ], [{ id: "r", earliestUtc: 0, latestUtc: 100, durationMinutes: 10 }])).toEqual({
      ok: true, value: { assignments: [{ requestId: "r", windowId: "z", startUtc: 50 }], unassigned: [] },
    });
  });
});

describe("assignPermits", () => {
  it("uses earliest expiration then id, inclusive dates and remaining entries in input order", () => {
    const permits: BorderPermit[] = [
      { id: "z", zone: "X", beginsDay: 0, endsDay: 5, entries: 1 },
      { id: "b", zone: "X", beginsDay: 2, endsDay: 3, entries: 1 },
      { id: "a", zone: "X", beginsDay: 2, endsDay: 3, entries: 1 },
      { id: "empty", zone: "X", beginsDay: 0, endsDay: 5, entries: 0 },
    ];
    const crossings: BorderCrossing[] = [
      { id: "a", zone: "X", day: 2 }, { id: "2", zone: "X", day: 3 },
      { id: "3", zone: "X", day: 5 }, { id: "4", zone: "X", day: 5 },
      { id: "5", zone: "x", day: 3 },
    ];
    expect(assignPermits(permits, crossings)).toEqual({ ok: true, value: {
      crossings: [
        { crossingId: "a", permitId: "a" }, { crossingId: "2", permitId: "b" }, { crossingId: "3", permitId: "z" },
      ],
      rejected: ["4", "5"],
      remaining: permits.map(({ id }) => ({ permitId: id, entries: 0 })),
    } });
    expect(assignPermits([permits[0]!, permits[0]!], [{ id: "x", zone: " ", day: 0 }])).toEqual({ ok: false, code: "INVALID_INPUT" });
  });
});

describe("reserveRest", () => {
  it("checks peak occupancy across partial overlaps, respecting priority and adjacent stays", () => {
    const stations: RestStation[] = [
      { id: "b", capacity: 3, opensAt: 0, closesAt: 30 },
      { id: "a", capacity: 3, opensAt: 0, closesAt: 30 },
    ];
    const requests: RestRequest[] = [
      { id: "d", start: 5, end: 15, partySize: 2, priority: 1 },
      { id: "c", start: 0, end: 20, partySize: 2, priority: 1 },
      { id: "b", start: 10, end: 20, partySize: 2, priority: 2 },
      { id: "a", start: 0, end: 10, partySize: 2, priority: 2 },
      { id: "e", start: 20, end: 30, partySize: 3, priority: 0 },
      { id: "f", start: 29, end: 30, partySize: 4, priority: 0 },
    ];
    expect(reserveRest(stations, requests)).toEqual({ ok: true, value: {
      reservations: [
        { requestId: "a", stationId: "a" }, { requestId: "b", stationId: "a" },
        { requestId: "c", stationId: "b" }, { requestId: "e", stationId: "a" },
      ],
      rejected: ["d", "f"],
    } });
    expect(reserveRest([stations[0]!, stations[0]!], [{ ...requests[0]!, priority: 1001 }])).toEqual({ ok: false, code: "INVALID_INPUT" });
  });

  it("does not sum nonconcurrent groups over a long stay", () => {
    expect(reserveRest(
      [{ id: "s", opensAt: 0, closesAt: 20, capacity: 3 }],
      [
        { id: "a", start: 0, end: 10, partySize: 2, priority: 2 },
        { id: "b", start: 10, end: 20, partySize: 2, priority: 2 },
        { id: "c", start: 0, end: 20, partySize: 1, priority: 1 },
      ],
    )).toEqual({ ok: true, value: {
      reservations: [{ requestId: "a", stationId: "s" }, { requestId: "b", stationId: "s" }, { requestId: "c", stationId: "s" }],
      rejected: [],
    } });
  });
});

describe("runtime validation and input preservation", () => {
  it("rejects malformed, sparse and missing arrays or values instead of throwing", () => {
    expect(assessCustoms(null as unknown as CustomsParcel[])).toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(assessCustoms(new Array<CustomsParcel>(1))).toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(planSlots([undefined as unknown as DeliveryWindow], [])).toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(assignPermits([], null as unknown as BorderCrossing[])).toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(reserveRest([], [{ id: "a", start: 0, end: 1, priority: NaN, partySize: 1 }])).toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(assessCustoms([{ id: " a", zone: "domestic", category: "gift", valueCents: 0, weightGrams: 1 }])).toEqual({ ok: false, code: "INVALID_INPUT" });
  });

  it("accepts frozen inputs and keeps them unchanged", () => {
    const parcel = Object.freeze({ id: "p", zone: "regional" as const, category: "toy" as const, valueCents: 101, weightGrams: 1 });
    const window = Object.freeze({ id: "w", day: 0, startMinute: 0, endMinute: 1, offsetMinutes: 0, capacity: 1 });
    const delivery = Object.freeze({ id: "d", earliestUtc: 0, latestUtc: 1, durationMinutes: 1 });
    const permit = Object.freeze({ id: "p", zone: "X", beginsDay: 0, endsDay: 1, entries: 1 });
    const crossing = Object.freeze({ id: "c", zone: "X", day: 0 });
    const station = Object.freeze({ id: "s", capacity: 1, opensAt: 0, closesAt: 1 });
    const request = Object.freeze({ id: "r", start: 0, end: 1, partySize: 1, priority: 0 });
    expect(assessCustoms(Object.freeze([parcel]) as unknown as CustomsParcel[]).ok).toBe(true);
    expect(planSlots(Object.freeze([window]) as unknown as DeliveryWindow[], Object.freeze([delivery]) as unknown as DeliveryRequest[]).ok).toBe(true);
    expect(assignPermits(Object.freeze([permit]) as unknown as BorderPermit[], Object.freeze([crossing]) as unknown as BorderCrossing[]).ok).toBe(true);
    expect(reserveRest(Object.freeze([station]) as unknown as RestStation[], Object.freeze([request]) as unknown as RestRequest[]).ok).toBe(true);
    expect(permit.entries).toBe(1);
    expect(request).toEqual({ id: "r", start: 0, end: 1, partySize: 1, priority: 0 });
  });

  it("rejects out-of-range values and invalid enums before reporting duplicates", () => {
    const parcel: CustomsParcel = { id: "p", zone: "domestic", category: "gift", valueCents: 0, weightGrams: 1 };
    for (const change of [
      { zone: "foreign" }, { category: "other" }, { valueCents: 1_000_001 },
      { valueCents: 0.5 }, { weightGrams: 0 }, { id: "" },
    ]) {
      expect(assessCustoms([parcel, parcel, { ...parcel, ...change } as CustomsParcel])).toEqual({ ok: false, code: "INVALID_INPUT" });
    }
    const window: DeliveryWindow = { id: "w", day: 0, startMinute: 0, endMinute: 1, offsetMinutes: 0, capacity: 1 };
    for (const change of [
      { day: 366 }, { startMinute: 1 }, { endMinute: 1441 },
      { offsetMinutes: -721 }, { capacity: 101 },
    ]) {
      expect(planSlots([{ ...window, ...change }], [])).toEqual({ ok: false, code: "INVALID_INPUT" });
    }
    const permit: BorderPermit = { id: "p", zone: "X", beginsDay: 0, endsDay: 1, entries: 1 };
    for (const change of [{ zone: "X " }, { beginsDay: 2 }, { endsDay: 100_001 }, { entries: -1 }]) {
      expect(assignPermits([{ ...permit, ...change }], [])).toEqual({ ok: false, code: "INVALID_INPUT" });
    }
    const station: RestStation = { id: "s", capacity: 1, opensAt: 0, closesAt: 1 };
    for (const change of [{ capacity: 1001 }, { opensAt: 1 }, { closesAt: 100_001 }]) {
      expect(reserveRest([{ ...station, ...change }], [])).toEqual({ ok: false, code: "INVALID_INPUT" });
    }
  });
});
