import { describe, expect, it } from "vitest";
import { planRoute } from "../src/tour/route";
import type { RouteStop } from "../src/tour/types";

describe("planRoute", () => {
  it("selects earliest start, then distance and id, and sorts skipped stops", () => {
    const stops: RouteStop[] = [
      { id: "z", x: 2, y: 0, opensAt: 10, closesAt: 10, serviceMinutes: 0 },
      { id: "b", x: 1, y: 0, opensAt: 10, closesAt: 10, serviceMinutes: 0 },
      { id: "a", x: 1, y: 0, opensAt: 10, closesAt: 10, serviceMinutes: 0 },
      { id: "skip-z", x: 100, y: 0, opensAt: 0, closesAt: 1, serviceMinutes: 0 },
      { id: "skip-a", x: 100, y: 0, opensAt: 0, closesAt: 1, serviceMinutes: 0 },
    ];
    stops.forEach(Object.freeze); Object.freeze(stops);
    expect(planRoute(stops, 0, 0, 0)).toEqual({ ok: true, value: {
      visits: [
        { id: "a", arrival: 1, start: 10, departure: 10 },
        { id: "b", arrival: 10, start: 10, departure: 10 },
      ], skipped: ["skip-a", "skip-z", "z"], finishAt: 10, distance: 1,
    } });
    expect(planRoute([], -1000, 1000, 100000)).toEqual({ ok: true, value: { visits: [], skipped: [], finishAt: 100000, distance: 0 } });
  });

  it("validates all stops and scalar inputs before duplicate detection", () => {
    const s: RouteStop = { id: "x", x: 0, y: 0, opensAt: 0, closesAt: 0, serviceMinutes: 0 };
    expect(planRoute([s, s, { ...s, id: "bad", closesAt: -1 }], 0, 0, 0)).toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(planRoute([s, s], 0, 0, 0)).toEqual({ ok: false, code: "DUPLICATE_ID" });
    expect(planRoute([s], NaN, 0, 0)).toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(planRoute(new Array(1), 0, 0, 0)).toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(planRoute([{ ...s, id: "" }], 0, 0, 0)).toEqual({ ok: false, code: "INVALID_INPUT" });
  });
});
