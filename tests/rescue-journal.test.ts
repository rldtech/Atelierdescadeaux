import { describe, expect, it } from "vitest";
import { load, save } from "../src/rescue-journal.js";
import type { State } from "../src/rescue-types.js";

function state(): State {
  return {
    parcels: [
      { id: "p", destination: "Paris", weight: 3, priority: -1 },
      { id: "unassigned", destination: "Rome", weight: 1, priority: 2 },
    ],
    sleighs: [{ id: "s", capacity: 3, destinations: [] }],
    assignments: { p: "s" },
    failed: [], loaded: [], shipped: [],
  };
}

describe("rescue journal", () => {
  it("round trips all data in an independent copy", () => {
    const input = state();
    const result = load(save(input));
    expect(result).toEqual(input);
    result.parcels[0]!.destination = "changed";
    result.sleighs[0]!.destinations.push("changed");
    result.assignments.p = "changed";
    expect(input).toEqual(state());
  });

  it("rejects malformed JSON and invalid structure", () => {
    expect(() => load("{")).toThrow();
    for (const invalid of [null, [], {}, { ...state(), extra: true }, { ...state(), assignments: [] }]) {
      expect(() => load(JSON.stringify(invalid))).toThrow();
    }
  });

  it("rejects invalid entities, duplicates, unsafe numbers and extra fields", () => {
    const samples: unknown[] = [
      { ...state(), parcels: [{ ...state().parcels[0], extra: 1 }] },
      { ...state(), parcels: [state().parcels[0], state().parcels[0]] },
      { ...state(), parcels: [{ ...state().parcels[0], weight: 0 }] },
      { ...state(), parcels: [{ ...state().parcels[0], priority: Number.MAX_SAFE_INTEGER + 1 }] },
      { ...state(), sleighs: [{ ...state().sleighs[0], capacity: -1 }] },
      { ...state(), sleighs: [{ ...state().sleighs[0], destinations: ["X", "X"] }] },
      { ...state(), sleighs: [{ ...state().sleighs[0], destinations: [""] }] },
      { ...state(), failed: ["s", "s"] },
    ];
    for (const invalid of samples) expect(() => load(JSON.stringify(invalid))).toThrow();
  });

  it("rejects invalid references, inconsistent statuses and capacity overflow", () => {
    const samples: unknown[] = [
      { ...state(), assignments: { missing: "s" } },
      { ...state(), assignments: { p: "missing" } },
      { ...state(), assignments: { p: 1 } },
      { ...state(), assignments: { p: "s", unassigned: "s" } },
      { ...state(), failed: ["missing"] },
      { ...state(), failed: ["s"] },
      { ...state(), loaded: ["unassigned"] },
      { ...state(), loaded: ["missing"] },
      { ...state(), shipped: ["p"] },
    ];
    for (const invalid of samples) expect(() => load(JSON.stringify(invalid))).toThrow();
  });

  it("accepts a loaded parcel retained on a failed sleigh", () => {
    const input = { ...state(), failed: ["s"], loaded: ["p"], shipped: ["p"] };
    expect(load(save(input))).toEqual(input);
  });

  it("detects overcapacity without overflowing safe integer arithmetic", () => {
    const input = state();
    input.parcels[0]!.weight = Number.MAX_SAFE_INTEGER;
    input.sleighs[0]!.capacity = Number.MAX_SAFE_INTEGER;
    expect(load(save(input))).toEqual(input);
    input.assignments.unassigned = "s";
    expect(() => load(save(input))).toThrow();
  });
});
