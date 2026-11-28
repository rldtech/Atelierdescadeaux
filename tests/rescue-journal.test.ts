import { describe, expect, it } from "vitest";
import { append, load, loadJournal, replay, save, saveJournal } from "../src/rescue-journal.js";
import type { Journal } from "../src/rescue-journal.js";
import type { State } from "../src/rescue-types.js";

function initial(): State {
  return {
    parcels: [
      { id: "p", destination: "FR", weight: 2, priority: 1 },
      { id: "unassigned", destination: "DE", weight: 1, priority: 0 },
    ],
    sleighs: [
      { id: "a", capacity: 2, destinations: ["FR"] },
      { id: "b", capacity: 3, destinations: ["FR", "DE"] },
    ],
    assignments: { p: "a" },
    failed: [],
    loaded: [],
    shipped: [],
  };
}

describe("rescue journal persistence", () => {
  it("round-trips an entire state with independent nested objects", () => {
    const state = initial();
    const result = load(save(state));
    expect(result).toEqual(state);
    result.parcels[0]!.id = "other";
    result.sleighs[0]!.destinations.push("DE");
    result.assignments.p = "b";
    result.failed.push("a");
    expect(state).toEqual(initial());
  });

  it("preserves special identifier keys and non-enumerable valid data", () => {
    const state = initial();
    state.parcels[0]!.id = "__proto__";
    state.assignments = Object.fromEntries([["__proto__", "a"]]);
    Object.defineProperty(state.assignments, "__proto__", { enumerable: false });
    Object.defineProperty(state.parcels[0]!, "weight", { enumerable: false });
    const expected = initial();
    expected.parcels[0]!.id = "__proto__";
    expected.assignments = Object.fromEntries([["__proto__", "a"]]);
    expect(load(save(state))).toEqual(expected);
    expect(replay({ initial: state, events: [] })).toEqual(expected);
  });

  it("rejects malformed JSON and invalid states both when saving and loading", () => {
    expect(() => load("{")).toThrow();
    const states: unknown[] = [
      null, [], { ...initial(), extra: true },
      { ...initial(), parcels: [{ ...initial().parcels[0], weight: 0 }] },
      { ...initial(), assignments: { p: "missing" } },
      { ...initial(), loaded: ["unassigned"] },
      { ...initial(), shipped: ["p"] },
      { ...initial(), sleighs: [{ ...initial().sleighs[0], capacity: 1 }] },
    ];
    for (const state of states) {
      expect(() => load(JSON.stringify(state))).toThrow();
      expect(() => save(state as State)).toThrow();
    }
  });

  it("continues after persistence with the same result as uninterrupted execution", () => {
    const empty: Journal = { initial: initial(), events: [] };
    const first = append(empty, { id: "1", type: "break", sleighId: "a" });
    const resumed = loadJournal(saveJournal(first));
    const second = { id: "2", type: "load", parcelId: "p" } as const;
    const third = { id: "3", type: "ship", parcelId: "p" } as const;
    const continuous = append(append(first, second), third);
    const recovered = append(append(resumed, second), third);
    expect(replay(recovered)).toEqual(replay(continuous));
    expect(replay(recovered).shipped).toEqual(["p"]);
    resumed.initial.parcels[0]!.id = "changed";
    resumed.events[0]!.id = "changed";
    expect(first.initial).toEqual(initial());
    expect(first.events[0]!.id).toBe("1");
  });

  it("validates the full event history during both save and load", () => {
    const invalid: unknown[] = [
      null,
      { initial: initial(), events: [], extra: true },
      { initial: initial(), events: [{ id: "x", type: "ship", parcelId: "p" }] },
      { initial: initial(), events: [{ id: "x", type: "break", sleighId: "unknown" }] },
      { initial: initial(), events: [{ id: "x", type: "break", sleighId: "a", extra: 1 }] },
      { initial: { ...initial(), failed: ["a"] }, events: [] },
    ];
    expect(() => loadJournal("{")).toThrow();
    for (const journal of invalid) {
      expect(() => saveJournal(journal as Journal)).toThrow();
      expect(() => loadJournal(JSON.stringify(journal))).toThrow();
    }
  });
});
