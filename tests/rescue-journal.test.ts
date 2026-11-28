import { describe, expect, it } from "vitest";
import { load, save } from "../src/rescue-journal.js";
import type { State } from "../src/rescue-types.js";

function exampleState(): State {
  return {
    parcels: [
      { id: "p1", destination: "Paris", weight: 5, priority: 2 },
      { id: "p2", destination: "Lyon", weight: 3, priority: -1 },
    ],
    sleighs: [
      { id: "s1", capacity: 10, destinations: [] },
      { id: "s2", capacity: 0, destinations: [] },
    ],
    assignments: { p1: "s1" },
    failed: ["s2"],
    loaded: [],
    shipped: [],
  };
}

describe("rescue journal", () => {
  it("round-trips every field, including unassigned parcels", () => {
    const state = exampleState();
    const serialized = save(state);

    expect(JSON.parse(serialized)).toEqual(state);
    expect(load(serialized)).toEqual(state);
  });

  it("returns independent copies on each load without changing the source", () => {
    const state = exampleState();
    const serialized = save(state);
    const first = load(serialized);
    const second = load(serialized);

    first.parcels[0]!.destination = "Nice";
    first.sleighs[0]!.destinations.push("Nice");
    first.assignments.p2 = "s1";
    first.failed.push("s1");
    first.loaded.push("p1");
    first.shipped.push("p1");

    expect(second).toEqual(state);
    expect(load(serialized)).toEqual(state);
    expect(state).toEqual(exampleState());
  });

  it.each(["", "{", "undefined", '{"parcels":}'])(
    "rejects malformed JSON %s",
    (serialized) => {
      expect(() => load(serialized)).toThrow();
    },
  );

  it.each([
    ["null", null],
    ["array", []],
    ["missing field", { ...exampleState(), shipped: undefined }],
    ["extra field", { ...exampleState(), extra: true }],
    ["duplicate parcel", { ...exampleState(), parcels: [exampleState().parcels[0], exampleState().parcels[0]] }],
    ["unknown assignment", { ...exampleState(), assignments: { p1: "missing" } }],
    ["over capacity", { ...exampleState(), sleighs: [{ id: "s1", capacity: 4, destinations: [] }, { id: "s2", capacity: 0, destinations: [] }] }],
    ["unsafe weight", { ...exampleState(), parcels: [{ id: "p1", destination: "Paris", weight: Number.MAX_SAFE_INTEGER + 1, priority: 2 }] }],
  ])("rejects an invalid state: %s", (_description, value) => {
    expect(() => load(JSON.stringify(value))).toThrow();
  });
});
