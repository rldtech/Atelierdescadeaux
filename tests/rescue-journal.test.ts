import { describe, expect, it } from "vitest";
import { load, save } from "../src/rescue-journal.js";
import type { State } from "../src/rescue-types.js";

function state(): State {
  return {
    parcels: [
      { id: "p", destination: "FR", weight: 2, priority: -1 },
      { id: "unassigned", destination: "US", weight: 1, priority: 3 },
    ],
    sleighs: [{ id: "s", capacity: 2, destinations: [] }],
    assignments: { p: "s" },
    failed: [], loaded: [], shipped: [],
  };
}

describe("rescue journal", () => {
  it("round trips all data including unassigned parcels with independent copies", () => {
    const original = state();
    const restored = load(save(original));
    expect(restored).toEqual(original);
    restored.parcels[0]!.id = "other";
    restored.sleighs[0]!.destinations.push("FR");
    restored.assignments.p = "other";
    expect(original).toEqual(state());
  });

  it("rejects invalid JSON and incorrect state structure", () => {
    for (const input of ["{", "null", "[]", "{}", JSON.stringify({ ...state(), extra: true }),
      JSON.stringify({ ...state(), parcels: [{ ...state().parcels[0], extra: 1 }] }),
      JSON.stringify({ ...state(), sleighs: [{ ...state().sleighs[0], destinations: ["FR", "FR"] }] }),
      JSON.stringify({ ...state(), assignments: [] })]) {
      expect(() => load(input)).toThrow();
    }
  });

  it("rejects malformed or duplicate identifiers and unsafe numbers", () => {
    const base = state();
    const invalid = [
      { ...base, parcels: [base.parcels[0], base.parcels[0]] },
      { ...base, sleighs: [base.sleighs[0], base.sleighs[0]] },
      { ...base, failed: ["s", "s"] },
      { ...base, parcels: [{ ...base.parcels[0], id: "" }] },
      { ...base, parcels: [{ ...base.parcels[0], destination: "" }] },
      { ...base, parcels: [{ ...base.parcels[0], weight: 0 }] },
      { ...base, parcels: [{ ...base.parcels[0], priority: 1.5 }] },
      { ...base, sleighs: [{ ...base.sleighs[0], capacity: Number.MAX_SAFE_INTEGER + 1 }] },
      { ...base, sleighs: [{ ...base.sleighs[0], capacity: -1 }] },
    ];
    for (const value of invalid) expect(() => load(JSON.stringify(value))).toThrow();
  });

  it("checks references, capacity, and physical state invariants", () => {
    const base = state();
    const invalid = [
      { ...base, assignments: { missing: "s" } },
      { ...base, assignments: { p: "missing" } },
      { ...base, assignments: { p: "s", unassigned: "s" } },
      { ...base, failed: ["missing"] },
      { ...base, failed: ["s"] },
      { ...base, loaded: ["unassigned"] },
      { ...base, loaded: ["missing"] },
      { ...base, shipped: ["p"] },
      { ...base, loaded: ["p"], shipped: ["missing"] },
    ];
    for (const value of invalid) expect(() => load(JSON.stringify(value))).toThrow();

    const stranded = { ...base, failed: ["s"], loaded: ["p"], shipped: ["p"] };
    expect(load(JSON.stringify(stranded))).toEqual(stranded);
  });

  it("does not enforce destination routing in the short tier", () => {
    const original = state();
    original.sleighs[0]!.destinations = ["US"];
    expect(load(save(original))).toEqual(original);
  });
});
