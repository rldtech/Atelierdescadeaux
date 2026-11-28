import { describe, expect, it } from "vitest";
import { assessCustoms, assignPermits, planSlots, reserveRest } from "../src/tour";
import type { BorderCrossing, BorderPermit, CustomsParcel, DeliveryRequest, DeliveryWindow, RestRequest, RestStation } from "../src/tour/types";

describe("assessCustoms", () => {
  it("calculates rounded individual duties, exemptions and inspection boundaries", () => {
    const parcels: CustomsParcel[] = [
      { id: "gift", zone: "international", category: "gift", valueCents: 5000, weightGrams: 1 },
      { id: "gift2", zone: "international", category: "gift", valueCents: 5001, weightGrams: 1 },
      { id: "food", zone: "domestic", category: "food", valueCents: 1, weightGrams: 10001 },
      { id: "toy", zone: "regional", category: "toy", valueCents: 20000, weightGrams: 10000 },
      { id: "high", zone: "international", category: "toy", valueCents: 20001, weightGrams: 1 },
    ];
    const before = structuredClone(parcels);
    expect(assessCustoms(parcels)).toEqual({ ok: true, value: {
      lines: [
        { id: "gift", dutyCents: 0, inspection: false },
        { id: "gift2", dutyCents: 601, inspection: false },
        { id: "food", dutyCents: 1, inspection: true },
        { id: "toy", dutyCents: 1200, inspection: false },
        { id: "high", dutyCents: 2601, inspection: true },
      ], totalDutyCents: 4403,
    } });
    expect(parcels).toEqual(before);
    expect(assessCustoms([])).toEqual({ ok: true, value: { lines: [], totalDutyCents: 0 } });
  });

  it("validates all input before reporting duplicates or arithmetic limits", () => {
    const parcel: CustomsParcel = { id: "p", zone: "international", category: "food", valueCents: 1_000_000, weightGrams: 1 };
    expect(assessCustoms([parcel, parcel, { ...parcel, id: "bad", weightGrams: 0 }])).toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(assessCustoms([parcel, parcel])).toEqual({ ok: false, code: "DUPLICATE_ID" });
    expect(assessCustoms(Array.from({ length: 67 }, (_, i) => ({ ...parcel, id: String(i) })))).toEqual({ ok: false, code: "LIMIT_EXCEEDED" });
    const atLimit = Array.from({ length: 125 }, (_, i) => ({ ...parcel, id: String(i), zone: "regional" as const }));
    expect(assessCustoms(atLimit)).toMatchObject({ ok: true, value: { totalDutyCents: 10_000_000 } });
    expect(assessCustoms([...atLimit, { ...atLimit[0]!, id: "extra" }])).toEqual({ ok: false, code: "LIMIT_EXCEEDED" });
    expect(assessCustoms([undefined] as never)).toEqual({ ok: false, code: "INVALID_INPUT" });
  });
});

describe("planSlots", () => {
  it("uses UTC intersections, earliest start, id tie-break and independent capacities", () => {
    const windows: DeliveryWindow[] = [
      { id: "z", day: 1, startMinute: 60, endMinute: 180, offsetMinutes: 60, capacity: 2 },
      { id: "a", day: 1, startMinute: 0, endMinute: 120, offsetMinutes: 0, capacity: 1 },
      { id: "early", day: 1, startMinute: 0, endMinute: 30, offsetMinutes: 60, capacity: 0 },
    ];
    const requests: DeliveryRequest[] = [
      { id: "a", earliestUtc: 1430, latestUtc: 1500, durationMinutes: 56 },
      { id: "r2", earliestUtc: 1444, latestUtc: 1500, durationMinutes: 56 },
      { id: "r3", earliestUtc: 1444, latestUtc: 1500, durationMinutes: 56 },
      { id: "r4", earliestUtc: 1444, latestUtc: 1500, durationMinutes: 56 },
    ];
    const before = structuredClone({ windows, requests });
    expect(planSlots(windows, requests)).toEqual({ ok: true, value: {
      assignments: [
        { requestId: "a", windowId: "a", startUtc: 1440 },
        { requestId: "r2", windowId: "z", startUtc: 1444 },
        { requestId: "r3", windowId: "z", startUtc: 1444 },
      ], unassigned: ["r4"],
    } });
    expect({ windows, requests }).toEqual(before);
    expect(planSlots([], requests)).toEqual({ ok: true, value: { assignments: [], unassigned: ["a", "r2", "r3", "r4"] } });
  });

  it("rejects malformed entries before duplicates and respects half-open endpoints", () => {
    const window: DeliveryWindow = { id: "w", day: 0, startMinute: 0, endMinute: 60, offsetMinutes: 0, capacity: 1 };
    const request: DeliveryRequest = { id: "r", earliestUtc: 60, latestUtc: 61, durationMinutes: 1 };
    expect(planSlots([window], [request])).toEqual({ ok: true, value: { assignments: [], unassigned: ["r"] } });
    expect(planSlots([window, window], [{ ...request, durationMinutes: 0 }])).toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(planSlots([window, window], [])).toEqual({ ok: false, code: "DUPLICATE_ID" });
    expect(planSlots([], [request, request])).toEqual({ ok: false, code: "DUPLICATE_ID" });
    expect(planSlots(null as never, [])).toEqual({ ok: false, code: "INVALID_INPUT" });
  });

  it("chooses the earliest UTC start even when another id sorts first", () => {
    expect(planSlots([
      { id: "a", day: 0, startMinute: 60, endMinute: 120, offsetMinutes: 0, capacity: 1 },
      { id: "z", day: 0, startMinute: 0, endMinute: 60, offsetMinutes: 60, capacity: 1 },
    ], [{ id: "r", earliestUtc: -60, latestUtc: 120, durationMinutes: 60 }])).toEqual({
      ok: true, value: { assignments: [{ requestId: "r", windowId: "z", startUtc: -60 }], unassigned: [] },
    });
  });
});

describe("assignPermits", () => {
  it("selects earliest expiration and id, consumes entries and preserves input order", () => {
    const permits: BorderPermit[] = [
      { id: "z", zone: "north", beginsDay: 1, endsDay: 3, entries: 1 },
      { id: "a", zone: "north", beginsDay: 1, endsDay: 3, entries: 1 },
      { id: "later", zone: "north", beginsDay: 1, endsDay: 4, entries: 1 },
      { id: "empty", zone: "south", beginsDay: 1, endsDay: 4, entries: 0 },
    ];
    const crossings: BorderCrossing[] = [
      { id: "a", zone: "north", day: 1 },
      { id: "b", zone: "north", day: 3 },
      { id: "c", zone: "north", day: 4 },
      { id: "d", zone: "north", day: 4 },
      { id: "e", zone: "south", day: 1 },
    ];
    const before = structuredClone({ permits, crossings });
    expect(assignPermits(permits, crossings)).toEqual({ ok: true, value: {
      crossings: [
        { crossingId: "a", permitId: "a" }, { crossingId: "b", permitId: "z" },
        { crossingId: "c", permitId: "later" },
      ], rejected: ["d", "e"], remaining: [
        { permitId: "z", entries: 0 }, { permitId: "a", entries: 0 },
        { permitId: "later", entries: 0 }, { permitId: "empty", entries: 0 },
      ],
    } });
    expect({ permits, crossings }).toEqual(before);
  });

  it("validates both lists before duplicate detection", () => {
    const permit: BorderPermit = { id: "p", zone: "z", beginsDay: 0, endsDay: 0, entries: 1 };
    const crossing: BorderCrossing = { id: "c", zone: "z", day: 0 };
    expect(assignPermits([permit, permit], [{ ...crossing, zone: " z" }])).toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(assignPermits([permit], [crossing, crossing])).toEqual({ ok: false, code: "DUPLICATE_ID" });
    expect(assignPermits([{ ...permit, beginsDay: 1 }], [])).toEqual({ ok: false, code: "INVALID_INPUT" });
  });
});

describe("reserveRest", () => {
  it("accounts for simultaneous occupancy, adjacency, priority and station id", () => {
    const stations: RestStation[] = [
      { id: "z", capacity: 2, opensAt: 0, closesAt: 20 },
      { id: "a", capacity: 3, opensAt: 0, closesAt: 20 },
    ];
    const requests: RestRequest[] = [
      { id: "last", start: 5, end: 15, partySize: 2, priority: 0 },
      { id: "one", start: 0, end: 10, partySize: 2, priority: 3 },
      { id: "two", start: 10, end: 20, partySize: 2, priority: 2 },
      { id: "bridge", start: 5, end: 15, partySize: 1, priority: 1 },
      { id: "reject", start: 0, end: 20, partySize: 3, priority: -1 },
    ];
    const before = structuredClone({ stations, requests });
    expect(reserveRest(stations, requests)).toEqual({ ok: true, value: {
      reservations: [
        { requestId: "one", stationId: "a" }, { requestId: "two", stationId: "a" },
        { requestId: "bridge", stationId: "a" }, { requestId: "last", stationId: "z" },
      ], rejected: ["reject"],
    } });
    expect({ stations, requests }).toEqual(before);
  });

  it("orders equal priorities by id and rejects malformed data before duplicates", () => {
    const station: RestStation = { id: "s", capacity: 1, opensAt: 0, closesAt: 10 };
    const request: RestRequest = { id: "b", start: 0, end: 10, partySize: 1, priority: 0 };
    expect(reserveRest([station], [request, { ...request, id: "a" }])).toEqual({ ok: true, value: {
      reservations: [{ requestId: "a", stationId: "s" }], rejected: ["b"],
    } });
    expect(reserveRest([station, station], [{ ...request, end: 0 }])).toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(reserveRest([station], [request, request])).toEqual({ ok: false, code: "DUPLICATE_ID" });
    expect(reserveRest([station], new Array(1))).toEqual({ ok: false, code: "INVALID_INPUT" });
  });
});

describe("runtime input validation", () => {
  it("rejects wrong types, unsafe numbers and unknown enum values", () => {
    expect(assessCustoms([{ id: "x", zone: "world", category: "gift", valueCents: 0, weightGrams: 1 }] as never)).toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(assessCustoms([{ id: " x", zone: "domestic", category: "gift", valueCents: 0, weightGrams: 1 }])).toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(planSlots([{ id: "x", day: 0, startMinute: 0, endMinute: 1, offsetMinutes: 0, capacity: 1.5 }], [])).toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(assignPermits([], [{ id: "x", zone: "z", day: Number.MAX_SAFE_INTEGER + 1 }])).toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(reserveRest([], [{ id: "x", start: 0, end: 1, partySize: "1", priority: 0 }] as never)).toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(reserveRest([], {} as never)).toEqual({ ok: false, code: "INVALID_INPUT" });
  });
});
