import { describe, expect, it } from "vitest";
import { reassign } from "../src/rescue-engine.js";
import { assertState } from "../src/rescue-validation.js";
import type { State } from "../src/rescue-types.js";

function fixture(): State {
  return {
    parcels: [
      { id: "z", destination: "north", weight: 2, priority: 100 },
      { id: "A", destination: "north", weight: 3, priority: -1 },
      { id: "a", destination: "north", weight: 3, priority: 99 },
      { id: "kept", destination: "north", weight: 2, priority: 0 },
      { id: "free", destination: "north", weight: 1, priority: 0 },
    ],
    sleighs: [
      { id: "broken", capacity: 8, destinations: [] },
      { id: "b", capacity: 3, destinations: ["elsewhere"] },
      { id: "A", capacity: 5, destinations: ["elsewhere"] },
      { id: "failed", capacity: 100, destinations: [] },
    ],
    assignments: { z: "broken", a: "broken", A: "broken", kept: "A" },
    failed: ["failed"], loaded: [], shipped: [],
  };
}

describe("reassign", () => {
  it("uses parcel and sleigh JavaScript lexical order and remaining capacity", () => {
    const state = fixture();
    const before = structuredClone(state);
    const result = reassign(state, "broken");
    expect(result.assignments).toEqual({ kept: "A", A: "A", a: "b" });
    expect(result.failed).toEqual(["failed", "broken"]);
    expect(result.parcels).toEqual(state.parcels);
    expect(result.sleighs).toEqual(state.sleighs);
    expect(state).toEqual(before);
    assertState(result);
  });

  it("returns deeply independent copies, including for repeated failures", () => {
    const state = fixture();
    const result = reassign(state, "failed");
    expect(result).toEqual(state);
    result.parcels[0]!.destination = "changed";
    result.sleighs[1]!.destinations.push("changed");
    result.assignments.z = "b";
    result.failed.push("b");
    result.loaded.push("z");
    result.shipped.push("z");
    expect(state).toEqual(fixture());
    const fresh = reassign(state, "broken");
    fresh.sleighs[1]!.destinations.push("other");
    fresh.parcels[0]!.weight = 10;
    expect(state).toEqual(fixture());
  });

  it("rejects unknown sleighs even when there are no parcels", () => {
    expect(() => reassign(fixture(), "missing")).toThrow();
  });

  it("handles arbitrary object keys and values without prototype mutation", () => {
    const state: State = {
      parcels: [{ id: "__proto__", destination: "x", weight: 1, priority: 0 }],
      sleighs: [
        { id: "broken", capacity: 1, destinations: [] },
        { id: "__proto__", capacity: 1, destinations: [] },
      ],
      assignments: JSON.parse('{"__proto__":"broken"}'),
      failed: [], loaded: [], shipped: [],
    };
    const result = reassign(state, "broken");
    expect(Object.hasOwn(result.assignments, "__proto__")).toBe(true);
    expect(result.assignments["__proto__"]).toBe("__proto__");
    expect(Object.getPrototypeOf(result.assignments)).toBe(Object.prototype);
    assertState(result);
  });
});
