import { describe, expect, it } from "vitest";
import { reserveRest } from "../src/tour/reservations";
import type { RestRequest, RestStation } from "../src/tour/types";

const station = (id: string, capacity = 4, opensAt = 0, closesAt = 100): RestStation =>
  ({ id, capacity, opensAt, closesAt });
const request = (
  id: string, start: number, end: number, partySize = 1, priority = 0,
): RestRequest => ({ id, start, end, partySize, priority });

describe("reserveRest", () => {
  it("orders requests by descending priority then JavaScript id, and stations by id", () => {
    expect(reserveRest(
      [station("z", 1), station("A", 1)],
      [request("b", 0, 10), request("a", 0, 10), request("high", 0, 10, 1, 1)],
    )).toEqual({
      ok: true,
      value: {
        reservations: [
          { requestId: "high", stationId: "A" },
          { requestId: "a", stationId: "z" },
        ],
        rejected: ["b"],
      },
    });
  });

  it("checks peak occupancy for partial overlaps, not the sum of all overlapping stays", () => {
    expect(reserveRest(
      [station("s", 4)],
      [
        request("first", 0, 5, 2, 3),
        request("second", 5, 10, 2, 2),
        request("spanning", 2, 8, 2, 1),
        request("excess", 4, 6, 1, 0),
        request("later", 8, 10, 2, -1),
      ],
    )).toEqual({
      ok: true,
      value: {
        reservations: [
          { requestId: "first", stationId: "s" },
          { requestId: "second", stationId: "s" },
          { requestId: "spanning", stationId: "s" },
          { requestId: "later", stationId: "s" },
        ],
        rejected: ["excess"],
      },
    });
  });

  it("detects occupancy peaks inside a request and tries the next station", () => {
    expect(reserveRest(
      [station("b", 3), station("a", 3)],
      [
        request("early", 0, 4, 2, 3),
        request("middle", 3, 6, 1, 2),
        request("long", 1, 8, 1, 1),
      ],
    )).toEqual({
      ok: true,
      value: { reservations: [
        { requestId: "early", stationId: "a" },
        { requestId: "middle", stationId: "a" },
        { requestId: "long", stationId: "b" },
      ], rejected: [] },
    });
  });

  it("uses half-open stays and allows exact opening and closing boundaries", () => {
    expect(reserveRest(
      [station("s", 2, 10, 20)],
      [
        request("a", 10, 15, 2, 2),
        request("b", 15, 20, 2, 1),
        request("outside", 9, 10),
        request("after", 20, 21),
      ],
    )).toEqual({
      ok: true,
      value: { reservations: [
        { requestId: "a", stationId: "s" }, { requestId: "b", stationId: "s" },
      ], rejected: ["after", "outside"] },
    });
  });

  it("handles empty inputs, zero capacity, inclusive limits and ids shared across arrays", () => {
    expect(reserveRest([], [])).toEqual({ ok: true, value: { reservations: [], rejected: [] } });
    expect(reserveRest(
      [station("same", 1000, 0, 100000), station("zero", 0)],
      [request("same", 0, 100000, 1000, -1000)],
    )).toEqual({ ok: true, value: {
      reservations: [{ requestId: "same", stationId: "same" }], rejected: [],
    } });
    expect(reserveRest([station("zero", 0)], [request("r", 0, 1)]))
      .toEqual({ ok: true, value: { reservations: [], rejected: ["r"] } });
  });

  it("does not mutate frozen input arrays or their objects", () => {
    const stations = Object.freeze([Object.freeze(station("z")), Object.freeze(station("a"))]);
    const requests = Object.freeze([Object.freeze(request("z", 0, 1)), Object.freeze(request("a", 1, 2))]);
    expect(reserveRest(stations as unknown as RestStation[], requests as unknown as RestRequest[])).toEqual({
      ok: true,
      value: { reservations: [
        { requestId: "a", stationId: "a" }, { requestId: "z", stationId: "a" },
      ], rejected: [] },
    });
    expect(stations.map((s) => s.id)).toEqual(["z", "a"]);
    expect(requests.map((r) => r.id)).toEqual(["z", "a"]);
  });

  it("validates all input before reporting duplicate ids", () => {
    const duplicateStations = [station("s"), station("s")];
    expect(reserveRest(duplicateStations, [request("r", 1, 1)]))
      .toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(reserveRest(duplicateStations, [])).toEqual({ ok: false, code: "DUPLICATE_ID" });
    expect(reserveRest([], [request("r", 0, 1), request("r", 1, 2)]))
      .toEqual({ ok: false, code: "DUPLICATE_ID" });
  });

  it("rejects malformed calls and every invalid field even without TypeScript", () => {
    const invalidStations: unknown[] = [
      null, {}, { ...station(" s"), id: " s" }, station(""), station("s", -1),
      station("s", 1001), station("s", 1.5), station("s", NaN),
      station("s", 1, -1), station("s", 1, 0, 100001), station("s", 1, 5, 5),
      { ...station("s"), capacity: "1" },
    ];
    const invalidRequests: unknown[] = [
      null, {}, request("r ", 0, 1), request("r", -1, 1), request("r", 0, 100001),
      request("r", 1, 1), request("r", 2, 1), request("r", 0, 1, 0),
      request("r", 0, 1, 1001), request("r", 0, 1, 1, -1001),
      request("r", 0, 1, 1, 1001), request("r", 0, 1, 1, Infinity),
      { ...request("r", 0, 1), start: "0" },
    ];
    const unchecked = reserveRest as (stations: unknown, requests: unknown) => unknown;
    for (const bad of [null, {}, "stations", new Array(1)]) {
      expect(unchecked(bad, [])).toEqual({ ok: false, code: "INVALID_INPUT" });
      expect(unchecked([], bad)).toEqual({ ok: false, code: "INVALID_INPUT" });
    }
    for (const bad of invalidStations) {
      expect(unchecked([bad], [])).toEqual({ ok: false, code: "INVALID_INPUT" });
    }
    for (const bad of invalidRequests) {
      expect(unchecked([], [bad])).toEqual({ ok: false, code: "INVALID_INPUT" });
    }
  });
});
