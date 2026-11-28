import { describe, expect, it } from "vitest";
import { load, save } from "../src/rescue-journal";
import type { State } from "../src/rescue-types";

function exampleState(): State {
  return {
    parcels: [
      { id: "p2", destination: "Paris", weight: 7, priority: -1 },
      { id: "p1", destination: "Lyon", weight: 3, priority: 2 },
      { id: "free", destination: "Nice", weight: 5, priority: 0 },
    ],
    sleighs: [
      { id: "s1", capacity: 10, destinations: [] },
      { id: "s2", capacity: 0, destinations: [] },
    ],
    assignments: { p2: "s1", p1: "s1" },
    failed: ["s2"],
    loaded: [],
    shipped: [],
  };
}

describe("rescue journal", () => {
  it("round-trips every field, including unassigned parcels, without changing its input", () => {
    const state = exampleState();
    const before = structuredClone(state);
    const serialized = save(state);

    expect(JSON.parse(serialized)).toEqual(before);
    expect(load(serialized)).toEqual(before);
    expect(state).toEqual(before);
  });

  it("returns independent copies on each load", () => {
    const state = exampleState();
    const serialized = save(state);
    const first = load(serialized);
    const second = load(serialized);

    first.parcels[0]!.destination = "changed";
    first.sleighs[0]!.destinations.push("changed");
    first.assignments.p2 = "s2";
    first.failed.push("s1");
    first.loaded.push("p2");
    first.shipped.push("p2");

    expect(state).toEqual(exampleState());
    expect(second).toEqual(exampleState());
    expect(load(serialized)).toEqual(exampleState());
  });

  it.each(["", "{", "null", "[]", '"state"', "42"])(
    "rejects malformed JSON or a non-state value: %s",
    (serialized) => {
      expect(() => load(serialized)).toThrow();
    },
  );

  it.each([
    ["missing field", (state: State) => { delete (state as Partial<State>).failed; }],
    ["extra field", (state: State) => { Object.assign(state, { extra: true }); }],
    ["extra parcel field", (state: State) => { Object.assign(state.parcels[0]!, { extra: true }); }],
    ["invalid parcel type", (state: State) => { state.parcels[0]!.weight = 0; }],
    ["unsafe priority", (state: State) => { state.parcels[0]!.priority = Number.MAX_SAFE_INTEGER + 1; }],
    ["duplicate parcel", (state: State) => { state.parcels.push({ ...state.parcels[0]! }); }],
    ["duplicate sleigh", (state: State) => { state.sleighs.push({ ...state.sleighs[0]! }); }],
    ["unknown parcel", (state: State) => { state.assignments.unknown = "s1"; }],
    ["unknown sleigh", (state: State) => { state.assignments.p1 = "unknown"; }],
    ["over capacity", (state: State) => { state.sleighs[0]!.capacity = 9; }],
    ["duplicate failure", (state: State) => { state.failed.push("s2"); }],
    ["unknown failure", (state: State) => { state.failed.push("unknown"); }],
    ["assignment to failed sleigh", (state: State) => { state.failed.push("s1"); }],
    ["nonempty destinations", (state: State) => { state.sleighs[0]!.destinations.push("Paris"); }],
    ["nonempty loaded", (state: State) => { state.loaded.push("p1"); }],
    ["nonempty shipped", (state: State) => { state.shipped.push("p1"); }],
  ])("rejects an invalid state: %s", (_description, mutate) => {
    const state = exampleState();
    mutate(state);
    expect(() => load(JSON.stringify(state))).toThrow();
  });
});
