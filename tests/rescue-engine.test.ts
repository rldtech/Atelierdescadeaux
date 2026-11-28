import { describe, expect, it } from "vitest";
import { reassign } from "../src/rescue-engine.js";
import type { State } from "../src/rescue-types.js";

function state(): State {
  return {
    parcels: [
      { id: "z", destination: "FR", weight: 3, priority: 100 },
      { id: "a", destination: "FR", weight: 4, priority: 0 },
      { id: "kept", destination: "FR", weight: 2, priority: 0 },
      { id: "free", destination: "FR", weight: 1, priority: 0 },
      { id: "B", destination: "FR", weight: 2, priority: -1 },
    ],
    sleighs: [
      { id: "broken", capacity: 9, destinations: [] },
      { id: "b", capacity: 5, destinations: [] },
      { id: "A", capacity: 5, destinations: [] },
    ],
    assignments: { z: "broken", a: "broken", kept: "A", B: "broken" },
    failed: [],
    loaded: [],
    shipped: [],
  };
}

describe("reassign", () => {
  it("uses parcel and sleigh id order, accounting for retained and new loads", () => {
    const original = state();
    const snapshot = structuredClone(original);
    const result = reassign(original, "broken");
    expect(result.assignments).toEqual({ kept: "A", B: "A", a: "b" });
    expect(result.failed).toEqual(["broken"]);
    expect(result.parcels).toEqual(original.parcels);
    expect(original).toEqual(snapshot);
  });

  it("returns an independent copy even for repeated failures", () => {
    const original = reassign(state(), "broken");
    const result = reassign(original, "broken");
    expect(result).toEqual(original);
    result.parcels[0]!.id = "changed";
    result.sleighs[0]!.destinations.push("FR");
    result.failed.push("b");
    result.assignments.extra = "b";
    expect(original.parcels[0]!.id).toBe("z");
    expect(original.sleighs[0]!.destinations).toEqual([]);
    expect(original.failed).toEqual(["broken"]);
    expect(original.assignments.extra).toBeUndefined();
  });

  it("rejects unknown sleighs and excludes previously failed sleighs", () => {
    const original = state();
    expect(() => reassign(original, "missing")).toThrow();
    original.failed.push("b");
    expect(reassign(original, "broken").assignments).toEqual({ kept: "A", B: "A" });
    expect(reassign(original, "broken").failed).toEqual(["b", "broken"]);
  });

  it("handles parcel ids that are special object property names", () => {
    const original: State = {
      parcels: [{ id: "__proto__", destination: "x", weight: 1, priority: 0 }],
      sleighs: [
        { id: "old", capacity: 1, destinations: [] },
        { id: "new", capacity: 1, destinations: [] },
      ],
      assignments: JSON.parse('{"__proto__":"old"}'),
      failed: [], loaded: [], shipped: [],
    };
    const result = reassign(original, "old");
    expect(Object.hasOwn(result.assignments, "__proto__")).toBe(true);
    expect(result.assignments["__proto__"]).toBe("new");
    expect(original.assignments["__proto__"]).toBe("old");
  });
});
