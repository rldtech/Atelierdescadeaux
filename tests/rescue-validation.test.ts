import { describe, expect, it } from "vitest";
import { assertState } from "../src/rescue-validation.js";
import type { State } from "../src/rescue-types.js";

function fixture(): State {
  return {
    parcels: [
      { id: "p", destination: "north", weight: 2, priority: -5 },
      { id: "q", destination: "south", weight: 1, priority: 1 },
    ],
    sleighs: [
      { id: "s", capacity: 3, destinations: ["elsewhere"] },
      { id: "f", capacity: 0, destinations: [] },
    ],
    assignments: { p: "s", q: "s" },
    failed: ["f"], loaded: [], shipped: [],
  };
}

describe("assertState", () => {
  it("accepts valid states without checking destinations and does not mutate them", () => {
    const state = fixture();
    const before = structuredClone(state);
    expect(() => assertState(state)).not.toThrow();
    expect(state).toEqual(before);
  });

  it("rejects missing and extra fields and non-objects at every level", () => {
    const malformed: unknown[] = [
      null, [], {}, { ...fixture(), extra: true },
      { ...fixture(), assignments: [] },
      { ...fixture(), parcels: [{ ...fixture().parcels[0], extra: true }] },
      { ...fixture(), sleighs: [{ id: "s", capacity: 1 }] },
      { ...fixture(), parcels: [null] },
    ];
    for (const value of malformed) expect(() => assertState(value)).toThrow();
  });

  it("rejects invalid numbers and identifiers", () => {
    for (const weight of [0, -1, 1.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1]) {
      const state = fixture();
      state.parcels[0]!.weight = weight;
      expect(() => assertState(state)).toThrow();
    }
    for (const capacity of [-1, 0.1, Number.MAX_SAFE_INTEGER + 1]) {
      const state = fixture();
      state.sleighs[0]!.capacity = capacity;
      expect(() => assertState(state)).toThrow();
    }
    for (const priority of [0.1, Infinity, Number.MAX_SAFE_INTEGER + 1]) {
      const state = fixture();
      state.parcels[0]!.priority = priority;
      expect(() => assertState(state)).toThrow();
    }
    const state = fixture();
    state.parcels[0]!.destination = "";
    expect(() => assertState(state)).toThrow();
    state.parcels[0]!.destination = "north";
    state.sleighs[0]!.id = "";
    expect(() => assertState(state)).toThrow();
  });

  it("rejects duplicates, unknown references, failed assignments and nonempty status lists", () => {
    const cases: Array<(state: State) => void> = [
      s => { s.parcels.push({ ...s.parcels[0]! }); },
      s => { s.sleighs.push({ ...s.sleighs[0]! }); },
      s => { s.sleighs[0]!.destinations.push("elsewhere"); },
      s => { s.sleighs[0]!.destinations.push(""); },
      s => { s.failed.push("f"); },
      s => { s.failed.push("missing"); },
      s => { s.assignments.unknown = "s"; },
      s => { s.assignments.p = "missing"; },
      s => { s.assignments.p = "f"; },
      s => { s.loaded.push("p"); },
      s => { s.shipped.push("p"); },
      s => { s.sleighs[0]!.capacity = 2; },
    ];
    for (const mutate of cases) {
      const state = fixture();
      mutate(state);
      expect(() => assertState(state)).toThrow();
    }
  });

  it("rejects sums over safe integer range without rounding away an overflow", () => {
    const state = fixture();
    state.sleighs[0]!.capacity = Number.MAX_SAFE_INTEGER;
    state.parcels[0]!.weight = Number.MAX_SAFE_INTEGER;
    state.parcels[1]!.weight = 1;
    expect(() => assertState(state)).toThrow();
    delete state.assignments.q;
    expect(() => assertState(state)).not.toThrow();
  });

  it("supports own __proto__ keys but rejects inherited references and sparse arrays", () => {
    const state: State = {
      parcels: [{ id: "__proto__", destination: "x", weight: 1, priority: 0 }],
      sleighs: [{ id: "constructor", capacity: 1, destinations: [] }],
      assignments: JSON.parse('{"__proto__":"constructor"}'),
      failed: [], loaded: [], shipped: [],
    };
    expect(() => assertState(state)).not.toThrow();
    state.assignments = JSON.parse('{"toString":"constructor"}');
    expect(() => assertState(state)).toThrow();
    state.assignments = {};
    state.loaded = Array(1);
    expect(() => assertState(state)).toThrow();
  });
});
