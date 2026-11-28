import { describe, expect, it } from "vitest";
import { reassign } from "../src/rescue-engine";
import type { State } from "../src/rescue-types";

function state(): State {
  return {
    parcels: [
      { id: "loaded", destination: "Paris", weight: 3, priority: 0 },
      { id: "z", destination: "Paris", weight: 3, priority: 9 },
      { id: "a", destination: "Paris", weight: 3, priority: 9 },
      { id: "free", destination: "Lyon", weight: 2, priority: 10 },
      { id: "keep", destination: "Paris", weight: 2, priority: 100 },
      { id: "no-route", destination: "Nice", weight: 1, priority: 20 },
    ],
    sleighs: [
      { id: "broken", capacity: 9, destinations: ["Paris"] },
      { id: "b", capacity: 3, destinations: ["Paris", "Lyon"] },
      { id: "a", capacity: 5, destinations: ["Paris", "Lyon"] },
    ],
    assignments: { loaded: "broken", z: "broken", a: "broken", keep: "a" },
    failed: [],
    loaded: ["loaded"],
    shipped: ["loaded"],
  };
}

describe("reassign", () => {
  it("preserves loaded parcels, prioritizes all candidates and uses route and capacity", () => {
    const initial = state();
    const result = reassign(initial, "broken");
    expect(result.assignments).toEqual({ loaded: "broken", keep: "a", free: "a", a: "b" });
    expect(result.failed).toEqual(["broken"]);
    expect(result.loaded).toEqual(["loaded"]);
    expect(result.shipped).toEqual(["loaded"]);
    expect(initial.assignments).toEqual({ loaded: "broken", z: "broken", a: "broken", keep: "a" });
    result.sleighs[0]!.destinations.push("Nice");
    result.parcels[0]!.weight = 5;
    expect(initial.sleighs[0]!.destinations).toEqual(["Paris"]);
    expect(initial.parcels[0]!.weight).toBe(3);
  });

  it("makes repeated failures independent no-ops and rejects unknown sleighs", () => {
    const first = reassign(state(), "broken");
    const again = reassign(first, "broken");
    expect(again).toEqual(first);
    expect(again).not.toBe(first);
    expect(again.assignments).not.toBe(first.assignments);
    expect(() => reassign(first, "missing")).toThrow();
  });

  it("uses safe priority comparison and handles special object keys", () => {
    const initial: State = {
      parcels: [
        { id: "__proto__", destination: "X", weight: 1, priority: Number.MAX_SAFE_INTEGER },
        { id: "constructor", destination: "X", weight: 1, priority: -Number.MAX_SAFE_INTEGER },
      ],
      sleighs: [
        { id: "failed", capacity: 0, destinations: [] },
        { id: "target", capacity: 1, destinations: ["X"] },
      ],
      assignments: {},
      failed: [], loaded: [], shipped: [],
    };
    const result = reassign(initial, "failed");
    expect(Object.hasOwn(result.assignments, "__proto__")).toBe(true);
    expect(result.assignments["__proto__"]).toBe("target");
    expect(Object.hasOwn(result.assignments, "constructor")).toBe(false);
  });
});
