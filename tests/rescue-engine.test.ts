import { describe, expect, it } from "vitest";
import { reassign } from "../src/rescue-engine";
import type { State } from "../src/rescue-types";

function fixture(): State {
  return {
    parcels: [
      { id: "z", destination: "north", weight: 3, priority: 100 },
      { id: "a", destination: "south", weight: 3, priority: 0 },
      { id: "kept", destination: "east", weight: 2, priority: 0 },
      { id: "unassigned", destination: "west", weight: 1, priority: 0 },
    ],
    sleighs: [
      { id: "broken", capacity: 6, destinations: [] },
      { id: "b", capacity: 3, destinations: [] },
      { id: "A", capacity: 5, destinations: [] },
      { id: "failed", capacity: 100, destinations: [] },
    ],
    assignments: { z: "broken", a: "broken", kept: "A" },
    failed: ["failed"],
    loaded: [],
    shipped: [],
  };
}

describe("reassign", () => {
  it("uses parcel and sleigh JavaScript lexical order, accounting for retained loads", () => {
    const state = fixture();
    const before = structuredClone(state);
    const result = reassign(state, "broken");
    expect(result.assignments).toEqual({ kept: "A", a: "A", z: "b" });
    expect(result.failed).toEqual(["failed", "broken"]);
    expect(result.parcels).toEqual(state.parcels);
    expect(result.sleighs).toEqual(state.sleighs);
    expect(state).toEqual(before);
  });

  it("leaves parcels without capacity unassigned and does not reconsider other unassigned parcels", () => {
    const state = fixture();
    state.sleighs[1]!.capacity = 2;
    expect(reassign(state, "broken").assignments).toEqual({ kept: "A", a: "A" });
  });

  it("returns an independent copy even for repeated failures", () => {
    const state = fixture();
    const result = reassign(state, "failed");
    expect(result).toEqual(state);
    result.parcels[0]!.destination = "changed";
    result.sleighs[0]!.destinations.push("changed");
    result.assignments.z = "changed";
    result.failed.push("changed");
    result.loaded.push("changed");
    result.shipped.push("changed");
    expect(state).toEqual(fixture());
    expect(() => reassign(state, "missing")).toThrow();
  });

  it("copies nested data on new failures and handles special object keys", () => {
    const state: State = {
      parcels: [{ id: "__proto__", destination: "x", weight: 1, priority: 0 }],
      sleighs: [
        { id: "x", capacity: 1, destinations: [] },
        { id: "y", capacity: 1, destinations: [] },
      ],
      assignments: JSON.parse('{"__proto__":"x"}'),
      failed: [], loaded: [], shipped: [],
    };
    const result = reassign(state, "x");
    expect(Object.hasOwn(result.assignments, "__proto__")).toBe(true);
    expect(result.assignments["__proto__"]).toBe("y");
    result.parcels[0]!.weight = 2;
    result.sleighs[1]!.destinations.push("new");
    expect(state.parcels[0]!.weight).toBe(1);
    expect(state.sleighs[1]!.destinations).toEqual([]);
  });
});
