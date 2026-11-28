import { describe, expect, it } from "vitest";
import { assertState } from "../src/rescue-validation";
import type { State } from "../src/rescue-types";

function fixture(): State {
  return {
    parcels: [
      { id: "__proto__", destination: "x", weight: 2, priority: Number.MIN_SAFE_INTEGER },
      { id: "constructor", destination: "x", weight: 1, priority: Number.MAX_SAFE_INTEGER },
      { id: "toString", destination: "y", weight: 1, priority: 0 },
    ],
    sleighs: [
      { id: "__proto__", capacity: 2, destinations: ["x"] },
      { id: "constructor", capacity: 2, destinations: ["x", "y"] },
    ],
    assignments: Object.fromEntries([["__proto__", "__proto__"], ["constructor", "constructor"]]),
    failed: ["__proto__"], loaded: ["__proto__"], shipped: ["__proto__"],
  };
}

describe("assertState", () => {
  it("accepts valid prototype-sensitive ids and loaded cargo on a failed sleigh without mutation", () => {
    const state = fixture();
    const serialized = JSON.stringify(state);
    expect(() => assertState(state)).not.toThrow();
    expect(JSON.stringify(state)).toBe(serialized);
    const parsed: unknown = JSON.parse(serialized);
    expect(() => assertState(parsed)).not.toThrow();
  });

  it.each([
    ["extra state field", (s: State) => Object.assign(s, { extra: 1 })],
    ["extra parcel field", (s: State) => Object.assign(s.parcels[0]!, { extra: 1 })],
    ["missing field", (s: State) => { delete (s as Partial<State>).shipped; }],
    ["empty id", (s: State) => { s.parcels[0]!.id = ""; }],
    ["duplicate parcel", (s: State) => { s.parcels.push({ ...s.parcels[0]! }); }],
    ["duplicate destination", (s: State) => { s.sleighs[0]!.destinations.push("x"); }],
    ["empty destination", (s: State) => { s.sleighs[0]!.destinations.push(""); }],
    ["unknown failure", (s: State) => { s.failed.push("unknown"); }],
    ["duplicate status", (s: State) => { s.loaded.push("__proto__"); }],
    ["shipped without loaded", (s: State) => { s.shipped.push("constructor"); }],
    ["loaded without assignment", (s: State) => { s.loaded.push("toString"); }],
    ["unknown parcel", (s: State) => { s.assignments.unknown = "constructor"; }],
    ["unknown sleigh", (s: State) => { Object.defineProperty(s.assignments, "constructor", { value: "unknown", enumerable: true, configurable: true, writable: true }); }],
    ["unloaded on failed sleigh", (s: State) => { s.loaded = []; s.shipped = []; }],
    ["wrong destination", (s: State) => { Object.defineProperty(s.assignments, "toString", { value: "constructor", enumerable: true }); s.sleighs[1]!.destinations = ["x"]; }],
    ["overcapacity", (s: State) => { Object.defineProperty(s.assignments, "toString", { value: "constructor", enumerable: true }); s.parcels[2]!.weight = 2; }],
    ["unsafe weight", (s: State) => { s.parcels[0]!.weight = Number.MAX_SAFE_INTEGER + 1; }],
    ["unsafe capacity", (s: State) => { s.sleighs[0]!.capacity = Number.MAX_SAFE_INTEGER + 1; }],
    ["fractional priority", (s: State) => { s.parcels[0]!.priority = 0.5; }],
    ["zero weight", (s: State) => { s.parcels[0]!.weight = 0; }],
    ["negative capacity", (s: State) => { s.sleighs[0]!.capacity = -1; }],
  ])("rejects %s", (_name, mutate) => {
    const state = fixture();
    mutate(state);
    expect(() => assertState(state)).toThrow();
  });

  it("rejects unsafe capacity totals without losing integer precision", () => {
    const state = fixture();
    state.failed = [];
    state.loaded = [];
    state.shipped = [];
    state.sleighs[0]!.capacity = Number.MAX_SAFE_INTEGER;
    state.parcels[0]!.weight = Number.MAX_SAFE_INTEGER;
    Object.defineProperty(state.assignments, "constructor", { value: "__proto__", enumerable: true, configurable: true, writable: true });
    expect(() => assertState(state)).toThrow();
  });

  it("rejects non-objects and sparse state arrays", () => {
    expect(() => assertState(null)).toThrow();
    const state = fixture();
    state.parcels = new Array(1);
    expect(() => assertState(state)).toThrow();
  });
});
