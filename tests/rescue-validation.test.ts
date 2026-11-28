import { describe, expect, it } from "vitest";
import type { State } from "../src/rescue-types";
import { assertState } from "../src/rescue-validation";

function fixture(): State {
  return {
    parcels: [
      { id: "p", destination: "north", weight: 4, priority: -1 },
      { id: "free", destination: "south", weight: 1, priority: 1 },
    ],
    sleighs: [
      { id: "s", capacity: 4, destinations: [] },
      { id: "broken", capacity: 0, destinations: [] },
    ],
    assignments: { p: "s" },
    failed: ["broken"], loaded: [], shipped: [],
  };
}

describe("assertState", () => {
  it("accepts valid short states, including unassigned parcels and empty destinations", () => {
    const state = fixture();
    const copy = structuredClone(state);
    expect(() => assertState(state)).not.toThrow();
    expect(state).toEqual(copy);
    expect(() => assertState({
      parcels: [], sleighs: [], assignments: {}, failed: [], loaded: [], shipped: [],
    })).not.toThrow();
  });

  it.each([
    ["null", () => null],
    ["array", () => []],
    ["missing field", () => { const s = fixture() as Partial<State>; delete s.failed; return s; }],
    ["extra state field", () => ({ ...fixture(), extra: true })],
    ["extra parcel field", () => { const s = fixture(); Object.assign(s.parcels[0]!, { extra: 1 }); return s; }],
    ["extra sleigh field", () => { const s = fixture(); Object.assign(s.sleighs[0]!, { extra: 1 }); return s; }],
    ["empty id", () => { const s = fixture(); s.parcels[0]!.id = ""; return s; }],
    ["empty destination", () => { const s = fixture(); s.parcels[0]!.destination = ""; return s; }],
    ["duplicate parcel", () => { const s = fixture(); s.parcels.push({ ...s.parcels[0]! }); return s; }],
    ["duplicate sleigh", () => { const s = fixture(); s.sleighs.push({ ...s.sleighs[0]! }); return s; }],
    ["duplicate failure", () => { const s = fixture(); s.failed.push("broken"); return s; }],
    ["unknown failure", () => { const s = fixture(); s.failed.push("unknown"); return s; }],
    ["unknown parcel", () => { const s = fixture(); s.assignments.unknown = "s"; return s; }],
    ["unknown sleigh", () => { const s = fixture(); s.assignments.p = "unknown"; return s; }],
    ["assignment to failed sleigh", () => { const s = fixture(); s.assignments.p = "broken"; return s; }],
    ["over capacity", () => { const s = fixture(); s.assignments.free = "s"; return s; }],
    ["nonempty destinations", () => { const s = fixture(); s.sleighs[0]!.destinations.push("north"); return s; }],
    ["loaded", () => { const s = fixture(); s.loaded.push("p"); return s; }],
    ["shipped", () => { const s = fixture(); s.shipped.push("p"); return s; }],
    ["zero weight", () => { const s = fixture(); s.parcels[0]!.weight = 0; return s; }],
    ["unsafe weight", () => { const s = fixture(); s.parcels[0]!.weight = Number.MAX_SAFE_INTEGER + 1; return s; }],
    ["fractional priority", () => { const s = fixture(); s.parcels[0]!.priority = 1.5; return s; }],
    ["negative capacity", () => { const s = fixture(); s.sleighs[0]!.capacity = -1; return s; }],
    ["wrong assignment type", () => ({ ...fixture(), assignments: [] })],
  ])("rejects %s", (_name, make) => {
    expect(() => assertState(make())).toThrow();
  });

  it("checks total load without overflowing safe integer arithmetic", () => {
    const s = fixture();
    s.sleighs[0]!.capacity = Number.MAX_SAFE_INTEGER;
    s.parcels[0]!.weight = Number.MAX_SAFE_INTEGER;
    s.assignments.free = "s";
    expect(() => assertState(s)).toThrow();
  });
});
