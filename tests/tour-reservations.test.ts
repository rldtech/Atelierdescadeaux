import { describe, expect, it } from "vitest";
import { reserveRest } from "../src/tour/reservations";

describe("reserveRest", () => {
  it("checks peak occupancy rather than the sum of partly overlapping stays", () => {
    const stations = Object.freeze([
      Object.freeze({ id: "b", capacity: 4, opensAt: 0, closesAt: 30 }),
      Object.freeze({ id: "a", capacity: 4, opensAt: 0, closesAt: 30 }),
    ]);
    const requests = Object.freeze([
      Object.freeze({ id: "first", start: 0, end: 10, partySize: 2, priority: 4 }),
      Object.freeze({ id: "second", start: 10, end: 20, partySize: 2, priority: 3 }),
      Object.freeze({ id: "third", start: 5, end: 15, partySize: 2, priority: 2 }),
      Object.freeze({ id: "fourth", start: 9, end: 11, partySize: 1, priority: 1 }),
    ]);
    expect(reserveRest(stations as never, requests as never)).toEqual({ ok: true, value: {
      reservations: [
        { requestId: "first", stationId: "a" }, { requestId: "second", stationId: "a" },
        { requestId: "third", stationId: "a" }, { requestId: "fourth", stationId: "b" },
      ], rejected: [],
    } });
  });

  it("sorts priority and id and does not reserve rejected requests", () => {
    expect(reserveRest([{ id: "s", capacity: 1, opensAt: 0, closesAt: 10 }], [
      { id: "z", start: 0, end: 5, partySize: 1, priority: 0 },
      { id: "a", start: 0, end: 5, partySize: 1, priority: 0 },
      { id: "later", start: 5, end: 10, partySize: 1, priority: -1 },
    ])).toEqual({ ok: true, value: {
      reservations: [{ requestId: "a", stationId: "s" }, { requestId: "later", stationId: "s" }],
      rejected: ["z"],
    } });
  });

  it("prioritizes invalid values over duplicates and validates interval bounds", () => {
    const s = { id: "s", capacity: 1, opensAt: 0, closesAt: 10 };
    expect(reserveRest([s, s], [{ id: "r", start: 1, end: 1, partySize: 1, priority: 0 }])).toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(reserveRest([s, s], [])).toEqual({ ok: false, code: "DUPLICATE_ID" });
    expect(reserveRest([], [undefined] as never)).toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(reserveRest([], [])).toEqual({ ok: true, value: { reservations: [], rejected: [] } });
  });
});
