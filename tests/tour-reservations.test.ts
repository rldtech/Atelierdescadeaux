import { describe, expect, it } from "vitest";
import { reserveRest } from "../src/tour/reservations";
import type { RestRequest, RestStation } from "../src/tour/types";

const station = (overrides: Partial<RestStation> = {}): RestStation => ({
  id: "station", capacity: 5, opensAt: 0, closesAt: 100, ...overrides,
});
const request = (overrides: Partial<RestRequest> = {}): RestRequest => ({
  id: "request", start: 10, end: 20, partySize: 1, priority: 0, ...overrides,
});

describe("reserveRest", () => {
  it("orders requests by descending priority and lexical id, and chooses the smallest eligible station id", () => {
    const stations = [
      station({ id: "z", capacity: 1 }),
      station({ id: "a", capacity: 1 }),
    ];
    const requests = [
      request({ id: "b" }),
      request({ id: "high", priority: 1 }),
      request({ id: "a" }),
    ];
    expect(reserveRest(stations, requests)).toEqual({
      ok: true,
      value: {
        reservations: [
          { requestId: "high", stationId: "a" },
          { requestId: "a", stationId: "z" },
        ],
        rejected: ["b"],
      },
    });
  });

  it("checks peak occupancy across partial overlaps without summing disjoint stays", () => {
    const requests = [
      request({ id: "first", start: 10, end: 20, partySize: 3, priority: 4 }),
      request({ id: "second", start: 20, end: 30, partySize: 3, priority: 3 }),
      request({ id: "spanning", start: 15, end: 25, partySize: 2, priority: 2 }),
      request({ id: "over-capacity", start: 19, end: 21, priority: 1 }),
      request({ id: "adjacent", start: 30, end: 40, partySize: 5 }),
    ];
    expect(reserveRest([station()], requests)).toEqual({
      ok: true,
      value: {
        reservations: [
          { requestId: "first", stationId: "station" },
          { requestId: "second", stationId: "station" },
          { requestId: "spanning", stationId: "station" },
          { requestId: "adjacent", stationId: "station" },
        ],
        rejected: ["over-capacity"],
      },
    });
  });

  it("requires opening for the whole stay, permits exact boundaries and ignores rejected requests", () => {
    expect(reserveRest(
      [station({ opensAt: 10, closesAt: 20, capacity: 2 })],
      [
        request({ id: "early", start: 9, end: 20, priority: 3 }),
        request({ id: "late", start: 10, end: 21, priority: 2 }),
        request({ id: "large", partySize: 3, priority: 1 }),
        request({ id: "fits", partySize: 2 }),
      ],
    )).toEqual({
      ok: true,
      value: { reservations: [{ requestId: "fits", stationId: "station" }], rejected: ["early", "late", "large"] },
    });
    expect(reserveRest([], [request()])).toEqual({ ok: true, value: { reservations: [], rejected: ["request"] } });
    expect(reserveRest([], [])).toEqual({ ok: true, value: { reservations: [], rejected: [] } });
  });

  it("validates all input before reporting duplicate ids and scopes duplicates to each array", () => {
    const duplicateStations = [station(), station()];
    expect(reserveRest(duplicateStations, [request({ partySize: 0 })])).toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(reserveRest(duplicateStations, [])).toEqual({ ok: false, code: "DUPLICATE_ID" });
    expect(reserveRest([], [request(), request()])).toEqual({ ok: false, code: "DUPLICATE_ID" });
    expect(reserveRest([station()], [request({ id: "station" })])).toEqual({
      ok: true,
      value: { reservations: [{ requestId: "station", stationId: "station" }], rejected: [] },
    });
  });

  it("rejects malformed runtime input, missing fields, unsafe integers and invalid bounds", () => {
    const invalidStations: unknown[] = [
      null, [], {}, station({ id: "" }), station({ id: " x" }),
      station({ capacity: -1 }), station({ capacity: 1001 }), station({ capacity: 1.5 }),
      station({ opensAt: 100 }), station({ closesAt: 100001 }),
    ];
    for (const invalid of invalidStations) {
      expect(reserveRest([invalid] as RestStation[], [])).toEqual({ ok: false, code: "INVALID_INPUT" });
    }
    const invalidRequests: unknown[] = [
      null, {}, request({ id: "x " }), request({ start: -1 }), request({ start: 20 }),
      request({ end: 100001 }), request({ partySize: 0 }), request({ partySize: 1001 }),
      request({ priority: -1001 }), request({ priority: 1001 }),
      request({ priority: Number.MAX_SAFE_INTEGER + 1 }), request({ priority: NaN }),
    ];
    for (const invalid of invalidRequests) {
      expect(reserveRest([], [invalid] as RestRequest[])).toEqual({ ok: false, code: "INVALID_INPUT" });
    }
    expect(reserveRest(null as unknown as RestStation[], [])).toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(reserveRest([], new Array(1) as RestRequest[])).toEqual({ ok: false, code: "INVALID_INPUT" });
  });

  it("does not mutate inputs and accepts inclusive numeric boundaries", () => {
    const stations = Object.freeze([
      Object.freeze(station({ id: "z", capacity: 0 })),
      Object.freeze(station({ id: "a", capacity: 1000, opensAt: 0, closesAt: 100000 })),
    ]);
    const requests = Object.freeze([
      Object.freeze(request({ id: "low", start: 99999, end: 100000, partySize: 1000, priority: -1000 })),
      Object.freeze(request({ id: "high", start: 0, end: 1, partySize: 1, priority: 1000 })),
    ]);
    expect(reserveRest(stations as unknown as RestStation[], requests as unknown as RestRequest[])).toEqual({
      ok: true,
      value: {
        reservations: [{ requestId: "high", stationId: "a" }, { requestId: "low", stationId: "a" }],
        rejected: [],
      },
    });
    expect(stations.map((item) => item.id)).toEqual(["z", "a"]);
    expect(requests.map((item) => item.id)).toEqual(["low", "high"]);
  });
});
