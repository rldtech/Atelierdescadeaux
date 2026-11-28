import { describe, expect, it } from "vitest";
import { reassign } from "../src/rescue-engine";
import type { State } from "../src/rescue-types";
import { assertState } from "../src/rescue-validation";

function fixture(): State {
  return {
    parcels: [
      { id: "kept", destination: "north", weight: 2, priority: 1 },
      { id: "loaded", destination: "north", weight: 1, priority: 20 },
      { id: "z", destination: "north", weight: 2, priority: 5 },
      { id: "A", destination: "north", weight: 2, priority: 5 },
      { id: "high", destination: "south", weight: 3, priority: 10 },
      { id: "orphan", destination: "north", weight: 1, priority: 8 },
      { id: "nowhere", destination: "west", weight: 1, priority: 99 },
    ],
    sleighs: [
      { id: "broken", capacity: 10, destinations: ["north", "south"] },
      { id: "a", capacity: 3, destinations: ["north", "south"] },
      { id: "B", capacity: 5, destinations: ["north"] },
    ],
    assignments: { kept: "B", loaded: "broken", z: "broken", A: "broken", high: "broken" },
    failed: [],
    loaded: ["loaded"],
    shipped: ["loaded"],
  };
}

describe("reassign", () => {
  it("uses priority, JS id order, destinations and remaining capacity without moving kept assignments", () => {
    const state = fixture();
    const result = reassign(state, "broken");
    expect(result.assignments).toEqual({
      kept: "B", loaded: "broken", high: "a", orphan: "B", A: "B",
    });
    expect(result.failed).toEqual(["broken"]);
    expect(state).toEqual(fixture());
    expect(result.loaded).toEqual(["loaded"]);
    expect(result.shipped).toEqual(["loaded"]);
  });

  it("returns a deep independent copy even when the failure is repeated", () => {
    const state = fixture();
    state.failed.push("broken");
    state.assignments = { loaded: "broken", kept: "B" };
    const copy = reassign(state, "broken");
    expect(copy).toEqual(state);
    copy.parcels[0]!.destination = "changed";
    copy.sleighs[0]!.destinations.push("changed");
    copy.assignments.loaded = "a";
    copy.failed.push("a");
    copy.loaded.push("kept");
    copy.shipped.push("kept");
    expect(state.parcels[0]!.destination).toBe("north");
    expect(state.sleighs[0]!.destinations).toEqual(["north", "south"]);
    expect(state.assignments.loaded).toBe("broken");
    expect(state.failed).toEqual(["broken"]);
    expect(state.loaded).toEqual(["loaded"]);
    expect(state.shipped).toEqual(["loaded"]);
  });

  it.each([false, true])("preserves non-enumerable state data for repeated failure: %s", (repeated) => {
    const state = fixture();
    if (repeated) {
      state.failed.push("broken");
      delete state.assignments.z;
      delete state.assignments.A;
      delete state.assignments.high;
    }
    for (const [object, key] of [
      [state, "parcels"],
      [state.parcels[0]!, "id"],
      [state.parcels[1]!, "destination"],
      [state.parcels[2]!, "weight"],
      [state.parcels[3]!, "priority"],
      [state.sleighs[0]!, "id"],
      [state.sleighs[1]!, "capacity"],
      [state.sleighs[2]!, "destinations"],
      [state.assignments, "kept"],
      [state.assignments, "loaded"],
      ...(!repeated ? [[state.assignments, "z"] as const] : []),
    ] as const) {
      Object.defineProperty(object, key, { enumerable: false });
    }
    assertState(state);
    const result = reassign(state, "broken");
    assertState(result);
    expect(result.parcels).toEqual(fixture().parcels);
    expect(result.sleighs).toEqual(fixture().sleighs);
    expect(result.assignments.kept).toBe("B");
    expect(result.assignments.loaded).toBe("broken");
    expect(result.assignments.z).toBeUndefined();
    if (!repeated) {
      expect(result.assignments.A).toBe("B");
      expect(result.assignments.high).toBe("a");
      expect(result.assignments.orphan).toBe("B");
    }
    result.parcels[0]!.id = "changed";
    result.sleighs[2]!.destinations.push("changed");
    result.assignments.loaded = "a";
    expect(state.parcels[0]!.id).toBe("kept");
    expect(state.sleighs[2]!.destinations).toEqual(["north"]);
    expect(state.assignments.loaded).toBe("broken");
    if (!repeated) expect(state.assignments.z).toBe("broken");
  });

  it("supports prototype-sensitive parcel and sleigh identifiers", () => {
    const state: State = {
      parcels: ["__proto__", "constructor", "toString"].map((id) =>
        ({ id, destination: "x", weight: 1, priority: 0 })),
      sleighs: [
        { id: "broken", capacity: 2, destinations: ["x"] },
        { id: "__proto__", capacity: 3, destinations: ["x"] },
      ],
      assignments: Object.fromEntries([["__proto__", "broken"], ["constructor", "broken"]]),
      failed: [], loaded: [], shipped: [],
    };
    const result = reassign(state, "broken");
    expect(Object.keys(result.assignments).sort()).toEqual(["__proto__", "constructor", "toString"].sort());
    expect(Object.entries(result.assignments).map(([, value]) => value)).toEqual([
      "__proto__", "__proto__", "__proto__",
    ]);
    expect(state.assignments["__proto__"]).toBe("broken");
  });

  it("rejects an unknown sleigh", () => {
    expect(() => reassign(fixture(), "missing")).toThrow();
  });
});
