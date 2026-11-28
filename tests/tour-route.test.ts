import { describe, expect, it } from "vitest";
import { planRoute } from "../src/tour/route";

describe("planRoute", () => {
  it("chooses earliest service, then distance and id, and sorts skipped stops", () => {
    const stops = [
      { id: "far", x: 2, y: 0, opensAt: 5, closesAt: 6, serviceMinutes: 1 },
      { id: "b", x: 1, y: 0, opensAt: 5, closesAt: 6, serviceMinutes: 1 },
      { id: "a", x: -1, y: 0, opensAt: 5, closesAt: 6, serviceMinutes: 1 },
      { id: "z", x: 100, y: 0, opensAt: 0, closesAt: 2, serviceMinutes: 0 },
    ];
    const snapshot = structuredClone(stops);
    expect(planRoute(stops, 0, 0, 0)).toEqual({ ok: true, value: {
      visits: [{ id: "a", arrival: 1, start: 5, departure: 6 }],
      skipped: ["b", "far", "z"], finishAt: 6, distance: 1,
    } });
    expect(stops).toEqual(snapshot);
  });
  it("handles zero-length service at closing and an empty route", () => {
    expect(planRoute([{ id: "s", x: 0, y: 0, opensAt: 3, closesAt: 3, serviceMinutes: 0 }], 0, 0, 3))
      .toEqual({ ok: true, value: { visits: [{ id: "s", arrival: 3, start: 3, departure: 3 }], skipped: [], finishAt: 3, distance: 0 } });
    expect(planRoute([], -1000, 1000, 100000)).toEqual({ ok: true, value: { visits: [], skipped: [], finishAt: 100000, distance: 0 } });
  });
  it("prioritizes invalid inputs over duplicates", () => {
    const stop = { id: "s", x: 0, y: 0, opensAt: 0, closesAt: 1, serviceMinutes: 0 };
    expect(planRoute([stop, stop], 0, 0, 0)).toEqual({ ok: false, code: "DUPLICATE_ID" });
    expect(planRoute([stop, stop, { ...stop, id: " bad" }], 0, 0, 0)).toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(planRoute([stop], 0, 0, Infinity)).toEqual({ ok: false, code: "INVALID_INPUT" });
  });
  it("rejects an array masquerading as a stop", () => {
    const stop = { id: "s", x: 0, y: 0, opensAt: 0, closesAt: 1, serviceMinutes: 0 };
    expect(planRoute([stop, stop, Object.assign([], stop)], 0, 0, 0))
      .toEqual({ ok: false, code: "INVALID_INPUT" });
  });
});
