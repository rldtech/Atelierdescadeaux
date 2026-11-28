import { describe, expect, it } from "vitest";
import { assertState } from "../src/rescue-validation.js";
import type { State } from "../src/rescue-types.js";

function state(): State {
  return {
    parcels: [
      { id: "p", destination: "FR", weight: 2, priority: -1 },
      { id: "q", destination: "DE", weight: 3, priority: 1 },
    ],
    sleighs: [
      { id: "a", capacity: 2, destinations: ["FR"] },
      { id: "b", capacity: 3, destinations: ["DE"] },
    ],
    assignments: { p: "a", q: "b" },
    failed: [], loaded: ["p"], shipped: ["p"],
  };
}

describe("assertState", () => {
  it("accepts valid states and loaded parcels retained on a failed sleigh", () => {
    const original = state();
    const before = structuredClone(original);
    expect(() => assertState(original)).not.toThrow();
    expect(original).toEqual(before);
    original.failed.push("a");
    original.sleighs[0]!.destinations = [];
    expect(() => assertState(original)).not.toThrow();
  });

  it("rejects malformed or extra fields, duplicate identifiers and unsafe numbers", () => {
    const invalid: unknown[] = [
      null, [], {}, { ...state(), extra: true },
      { ...state(), parcels: [{ ...state().parcels[0], extra: 1 }] },
      { ...state(), parcels: [state().parcels[0], state().parcels[0]] },
      { ...state(), sleighs: [state().sleighs[0], state().sleighs[0]] },
      { ...state(), parcels: [{ ...state().parcels[0], weight: 0 }] },
      { ...state(), parcels: [{ ...state().parcels[0], priority: Number.MAX_SAFE_INTEGER + 1 }] },
      { ...state(), sleighs: [{ ...state().sleighs[0], capacity: -1 }] },
      { ...state(), sleighs: [{ ...state().sleighs[0], destinations: ["FR", "FR"] }] },
      { ...state(), failed: new Array(1) },
    ];
    for (const value of invalid) expect(() => assertState(value)).toThrow();
  });

  it("rejects invalid references, inconsistent statuses and capacity or destination violations", () => {
    const mutations: Array<(s: State) => void> = [
      (s) => { s.failed.push("unknown"); },
      (s) => { s.loaded.push("unknown"); },
      (s) => { s.shipped.push("q"); },
      (s) => { s.loaded.push("p"); },
      (s) => { delete s.assignments.p; },
      (s) => { s.assignments.p = "unknown"; },
      (s) => { s.assignments.unknown = "a"; },
      (s) => { s.failed.push("b"); },
      (s) => { s.sleighs[0]!.capacity = 1; },
      (s) => { s.sleighs[0]!.destinations = ["DE"]; },
      (s) => { s.failed.push("a"); s.sleighs[0]!.capacity = 1; },
    ];
    for (const mutate of mutations) {
      const value = state();
      mutate(value);
      expect(() => assertState(value)).toThrow();
    }
  });

  it("handles aggregate weights without unsafe integer overflow", () => {
    const value = state();
    value.parcels[0]!.weight = Number.MAX_SAFE_INTEGER;
    value.parcels[1]!.weight = 1;
    value.parcels[1]!.destination = "FR";
    value.sleighs[0]!.capacity = Number.MAX_SAFE_INTEGER;
    value.assignments.q = "a";
    expect(() => assertState(value)).toThrow();
  });
});
