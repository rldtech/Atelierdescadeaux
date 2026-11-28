import { describe, expect, it } from "vitest";
import { reassign } from "../src/rescue-engine.js";
import { append, load, loadJournal, replay, save, saveJournal } from "../src/rescue-journal.js";
import type { Event, Journal } from "../src/rescue-replay.js";
import type { State } from "../src/rescue-types.js";
import { assertState } from "../src/rescue-validation.js";

function fixture(): State {
  return {
    parcels: [
      { id: "z", destination: "FR", weight: 2, priority: 1 },
      { id: "b", destination: "FR", weight: 3, priority: 5 },
      { id: "a", destination: "FR", weight: 2, priority: 5 },
      { id: "c", destination: "DE", weight: 1, priority: 10 },
      { id: "fixed", destination: "FR", weight: 1, priority: 0 },
      { id: "aboard", destination: "FR", weight: 1, priority: 0 },
    ],
    sleighs: [
      { id: "broken", capacity: 6, destinations: ["FR"] },
      { id: "2", capacity: 3, destinations: ["FR", "DE"] },
      { id: "10", capacity: 4, destinations: ["FR"] },
    ],
    assignments: { z: "broken", b: "broken", aboard: "broken", fixed: "10" },
    failed: [],
    loaded: ["aboard"],
    shipped: [],
  };
}

describe("long rescue reassignment", () => {
  it("preserves loaded parcels and existing assignments, then assigns all candidates in priority and lexical order", () => {
    const state = fixture();
    const before = structuredClone(state);
    const result = reassign(state, "broken");
    expect(result.assignments).toEqual({ aboard: "broken", fixed: "10", c: "2", a: "10", z: "2" });
    expect(result.failed).toEqual(["broken"]);
    expect(state).toEqual(before);
    assertState(result);
    result.parcels[0]!.destination = "changed";
    result.sleighs[0]!.destinations.push("changed");
    result.loaded.push("changed");
    expect(state).toEqual(before);
  });

  it("leaves a repeated failure unchanged but returns a deep copy", () => {
    const state = reassign(fixture(), "broken");
    const result = reassign(state, "broken");
    expect(result).toEqual(state);
    expect(result).not.toBe(state);
    expect(result.assignments).not.toBe(state.assignments);
    expect(result.sleighs[0]!.destinations).not.toBe(state.sleighs[0]!.destinations);
    expect(() => reassign(state, "missing")).toThrow();
  });

  it("supports special object-key identifiers and safe integer priorities", () => {
    const state: State = {
      parcels: [
        { id: "__proto__", destination: "FR", weight: 1, priority: Number.MAX_SAFE_INTEGER },
        { id: "constructor", destination: "FR", weight: 1, priority: Number.MIN_SAFE_INTEGER },
      ],
      sleighs: [{ id: "broken", capacity: 0, destinations: [] }, { id: "ok", capacity: 1, destinations: ["FR"] }],
      assignments: {}, failed: [], loaded: [], shipped: [],
    };
    const result = reassign(state, "broken");
    expect(Object.hasOwn(result.assignments, "__proto__")).toBe(true);
    expect(result.assignments["__proto__"]).toBe("ok");
    expect(Object.hasOwn(result.assignments, "constructor")).toBe(false);
    expect(load(save(result))).toEqual(result);
  });

  it("tries later sleighs, does not stop at an unplaceable parcel and matches destinations exactly", () => {
    const state: State = {
      parcels: [
        { id: "large", destination: "FR", weight: 4, priority: 10 },
        { id: "small", destination: "FR", weight: 2, priority: 5 },
        { id: "case", destination: "fr", weight: 1, priority: 0 },
      ],
      sleighs: [
        { id: "failed", capacity: 0, destinations: [] },
        { id: "a", capacity: 1, destinations: ["FR"] },
        { id: "b", capacity: 2, destinations: ["FR"] },
      ],
      assignments: {}, failed: [], loaded: [], shipped: [],
    };
    expect(reassign(state, "failed").assignments).toEqual({ small: "b" });
  });
});

describe("state serialization and validation", () => {
  it("round-trips an independent state including unassigned parcels", () => {
    const state = fixture();
    const result = load(save(state));
    expect(result).toEqual(state);
    result.sleighs[0]!.destinations.push("DE");
    expect(state.sleighs[0]!.destinations).toEqual(["FR"]);
  });

  it("rejects malformed, extra, duplicate, inconsistent and unsafe values", () => {
    const invalid: unknown[] = [
      null, [], {}, { ...fixture(), extra: true },
      { ...fixture(), parcels: [{ ...fixture().parcels[0], extra: true }] },
      { ...fixture(), parcels: [fixture().parcels[0], fixture().parcels[0]] },
      { ...fixture(), sleighs: [fixture().sleighs[0], fixture().sleighs[0]] },
      { ...fixture(), sleighs: [{ id: "broken", capacity: 1, destinations: ["FR", "FR"] }] },
      { ...fixture(), failed: ["missing"] },
      { ...fixture(), failed: ["broken", "broken"] },
      { ...fixture(), loaded: ["missing"] },
      { ...fixture(), loaded: ["a"] },
      { ...fixture(), shipped: ["z"] },
      { ...fixture(), assignments: { missing: "broken" } },
      { ...fixture(), assignments: { z: "missing" } },
      { ...fixture(), failed: ["broken"] },
      { ...fixture(), assignments: { c: "broken" } },
      { ...fixture(), assignments: { z: "2", b: "2", aboard: "broken" } },
      { ...fixture(), parcels: [{ id: "p", destination: "", weight: 1, priority: 1 }] },
      { ...fixture(), parcels: [{ id: "p", destination: "FR", weight: 0, priority: 1 }] },
      { ...fixture(), parcels: [{ id: "p", destination: "FR", weight: 1, priority: Number.MAX_SAFE_INTEGER + 1 }] },
      { ...fixture(), sleighs: [{ id: "s", destinations: [], capacity: -1 }] },
    ];
    for (const value of invalid) {
      expect(() => assertState(value)).toThrow();
      expect(() => load(JSON.stringify(value))).toThrow();
    }
    expect(() => load("{")).toThrow();
  });

  it("allows loaded and shipped parcels to remain on a failed sleigh", () => {
    const state = fixture();
    state.assignments = { aboard: "broken" };
    state.failed = ["broken"];
    state.shipped = ["aboard"];
    expect(() => assertState(state)).not.toThrow();
  });

  it("detects capacity overflow even when sums exceed the safe integer range", () => {
    const state: State = {
      parcels: [
        { id: "a", destination: "FR", weight: Number.MAX_SAFE_INTEGER, priority: 0 },
        { id: "b", destination: "FR", weight: 1, priority: 0 },
      ],
      sleighs: [{ id: "s", capacity: Number.MAX_SAFE_INTEGER, destinations: ["FR"] }],
      assignments: { a: "s", b: "s" }, failed: [], loaded: [], shipped: [],
    };
    expect(() => assertState(state)).toThrow();
  });
});

describe("rescue journal", () => {
  const loadEvent: Event = { id: "1", type: "load", parcelId: "z" };
  const breakEvent: Event = { id: "2", type: "break", sleighId: "broken" };
  const shipEvent: Event = { id: "3", type: "ship", parcelId: "z" };

  it("resumes a serialized journal exactly as a continuous execution", () => {
    const initial: Journal = { initial: fixture(), events: [] };
    const first = append(initial, loadEvent);
    const resumed = append(loadJournal(saveJournal(first)), shipEvent);
    const continuous = append(first, shipEvent);
    expect(replay(resumed)).toEqual(replay(continuous));
    expect(replay(append(resumed, breakEvent)).assignments.z).toBe("broken");
    expect(initial.events).toEqual([]);
    resumed.initial.parcels[0]!.weight = 99;
    resumed.events[0]!.id = "changed";
    expect(first.initial.parcels[0]!.weight).toBe(2);
    expect(first.events[0]!.id).toBe("1");
  });

  it("ignores identical event ids regardless of key order and rejects conflicting ids", () => {
    const initial: Journal = { initial: fixture(), events: [loadEvent] };
    const duplicate = { parcelId: "z", type: "load", id: "1" } as const;
    expect(replay({ ...initial, events: [loadEvent, duplicate] }).loaded).toEqual(["aboard", "z"]);
    expect(append(initial, duplicate)).toEqual(initial);
    const conflict = { id: "1", type: "load", parcelId: "b" } as const;
    expect(() => append(initial, conflict)).toThrow();
    expect(() => replay({ ...initial, events: [loadEvent, conflict] })).toThrow();
    expect(initial.events).toEqual([loadEvent]);
  });

  it("rejects unknown, invalid and inapplicable events without mutation", () => {
    const journal: Journal = { initial: fixture(), events: [] };
    const before = structuredClone(journal);
    const invalid: unknown[] = [
      { id: "", type: "break", sleighId: "broken" },
      { id: "x", type: "break", sleighId: "missing" },
      { id: "x", type: "load", parcelId: "missing" },
      { id: "x", type: "load", parcelId: "a" },
      { id: "x", type: "load", parcelId: "aboard" },
      { id: "x", type: "ship", parcelId: "z" },
      { id: "x", type: "load", parcelId: "z", extra: true },
      { id: "x", type: "other", parcelId: "z" },
    ];
    for (const event of invalid) {
      expect(() => append(journal, event as Event)).toThrow();
      expect(() => replay({ ...journal, events: [event as Event] })).toThrow();
    }
    const failed = append(journal, breakEvent);
    expect(() => append(failed, { id: "ship", type: "ship", parcelId: "aboard" })).toThrow();
    expect(() => append(failed, { id: "load", type: "load", parcelId: "aboard" })).toThrow();
    const shipped = append(append(journal, loadEvent), shipEvent);
    expect(() => append(shipped, { id: "again", type: "ship", parcelId: "z" })).toThrow();
    expect(() => append(shipped, { id: "again", type: "load", parcelId: "z" })).toThrow();
    expect(journal).toEqual(before);
  });

  it("validates the entire journal when saving and loading", () => {
    const journal: Journal = { initial: fixture(), events: [{ id: "x", type: "ship", parcelId: "z" }] };
    expect(() => saveJournal(journal)).toThrow();
    expect(() => loadJournal(JSON.stringify(journal))).toThrow();
    expect(() => loadJournal(JSON.stringify({ initial: fixture(), events: [], extra: true }))).toThrow();
    expect(() => loadJournal("{")).toThrow();
  });
});
