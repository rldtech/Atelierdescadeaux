import { describe, expect, it } from "vitest";
import { reassign } from "../src/rescue-engine.js";
import type { State } from "../src/rescue-types.js";

function state(): State {
  return {
    parcels: [
      { id: "z", destination: "Paris", weight: 3, priority: 100 },
      { id: "A", destination: "Paris", weight: 4, priority: 0 },
      { id: "a", destination: "Paris", weight: 2, priority: 50 },
      { id: "existing", destination: "Paris", weight: 3, priority: 0 },
      { id: "unassigned", destination: "Paris", weight: 1, priority: 0 },
    ],
    sleighs: [
      { id: "broken", capacity: 9, destinations: [] },
      { id: "b", capacity: 4, destinations: [] },
      { id: "A", capacity: 5, destinations: [] },
    ],
    assignments: { z: "broken", A: "broken", a: "broken", existing: "A" },
    failed: [],
    loaded: [],
    shipped: [],
  };
}

describe("reassign", () => {
  it("uses parcel and sleigh id order, accounting for retained assignments", () => {
    const input = state();
    const original = structuredClone(input);
    const result = reassign(input, "broken");
    expect(result.assignments).toEqual({ existing: "A", A: "b", a: "A" });
    expect(result.failed).toEqual(["broken"]);
    expect(input).toEqual(original);
    expect(result.parcels).toEqual(input.parcels);
    expect(result.sleighs).toEqual(input.sleighs);
  });

  it("returns a deep independent copy even for a repeated failure", () => {
    const input = state();
    const first = reassign(input, "broken");
    const second = reassign(first, "broken");
    expect(second).toEqual(first);
    second.parcels[0]!.destination = "changed";
    second.sleighs[0]!.destinations.push("changed");
    second.failed.push("b");
    second.assignments.existing = "b";
    expect(first.parcels[0]!.destination).toBe("Paris");
    expect(first.sleighs[0]!.destinations).toEqual([]);
    expect(first.failed).toEqual(["broken"]);
    expect(first.assignments.existing).toBe("A");
    expect(() => reassign(input, "missing")).toThrow();
  });

  it("handles special object-key ids and multiple failures", () => {
    const input: State = {
      parcels: [{ id: "__proto__", destination: "X", weight: 1, priority: 0 }],
      sleighs: [
        { id: "broken", capacity: 1, destinations: [] },
        { id: "next", capacity: 1, destinations: [] },
      ],
      assignments: Object.fromEntries([["__proto__", "broken"]]),
      failed: [], loaded: [], shipped: [],
    };
    const next = reassign(input, "broken");
    expect(Object.hasOwn(next.assignments, "__proto__")).toBe(true);
    expect(next.assignments["__proto__"]).toBe("next");
    const last = reassign(next, "next");
    expect(last.failed).toEqual(["broken", "next"]);
    expect(Object.keys(last.assignments)).toEqual([]);
  });
});
