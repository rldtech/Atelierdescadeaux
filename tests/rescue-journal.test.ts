import { describe, expect, it } from "vitest";
import { append, load, loadJournal, replay, save, saveJournal } from "../src/rescue-journal";
import { assertState } from "../src/rescue-validation";
import type { Journal } from "../src/rescue-replay";
import type { State } from "../src/rescue-types";

function initial(): State {
  return {
    parcels: [
      { id: "p", destination: "X", weight: 2, priority: 1 },
      { id: "q", destination: "X", weight: 3, priority: 2 },
      { id: "free", destination: "Y", weight: 1, priority: 0 },
    ],
    sleighs: [
      { id: "s1", capacity: 5, destinations: ["X"] },
      { id: "s2", capacity: 3, destinations: ["X"] },
    ],
    assignments: { p: "s1", q: "s1" },
    failed: [], loaded: [], shipped: [],
  };
}

describe("state validation and serialization", () => {
  it("round trips all data without aliases", () => {
    const state = initial();
    const copy = load(save(state));
    expect(copy).toEqual(state);
    copy.parcels[0]!.id = "changed";
    expect(state.parcels[0]!.id).toBe("p");
    expect(() => load("{")).toThrow();
  });

  it("rejects malformed, inconsistent, and overflowing states", () => {
    const invalid: unknown[] = [
      null, {}, { ...initial(), extra: true },
      { ...initial(), failed: ["unknown"] },
      { ...initial(), failed: ["s1"] },
      { ...initial(), loaded: ["free"] },
      { ...initial(), loaded: ["p", "p"] },
      { ...initial(), shipped: ["q"] },
      { ...initial(), assignments: { unknown: "s1" } },
      { ...initial(), assignments: { p: "unknown" } },
      { ...initial(), assignments: { free: "s1" } },
      { ...initial(), sleighs: [{ id: "s1", capacity: 4, destinations: ["X"] }] },
      { ...initial(), parcels: [{ id: "p", destination: "X", weight: 0, priority: 1 }] },
      { ...initial(), parcels: [{ id: "p", destination: "X", weight: 1, priority: Number.MAX_SAFE_INTEGER + 1 }] },
      { ...initial(), sleighs: [{ id: "s1", capacity: 5, destinations: ["X", "X"] }] },
      { ...initial(), sleighs: [{ id: "s1", capacity: 5, destinations: Array(1) }] },
      { ...initial(), parcels: [...initial().parcels, initial().parcels[0]] },
      { ...initial(), sleighs: [...initial().sleighs, initial().sleighs[0]] },
      { ...initial(), parcels: [{ ...initial().parcels[0], unexpected: true }] },
    ];
    for (const value of invalid) {
      expect(() => assertState(value)).toThrow();
      expect(() => load(JSON.stringify(value))).toThrow();
    }
    const validFailed = { ...initial(), failed: ["s1"], loaded: ["p"], assignments: { p: "s1" } };
    expect(() => assertState(validFailed)).not.toThrow();
  });

  it("rejects a mathematical capacity sum beyond the safe integer range", () => {
    const state: State = {
      parcels: [
        { id: "a", destination: "X", weight: Number.MAX_SAFE_INTEGER, priority: 0 },
        { id: "b", destination: "X", weight: 1, priority: 0 },
      ],
      sleighs: [{ id: "s", destinations: ["X"], capacity: Number.MAX_SAFE_INTEGER }],
      assignments: { a: "s", b: "s" }, failed: [], loaded: [], shipped: [],
    };
    expect(() => assertState(state)).toThrow();
  });
});

describe("journal", () => {
  it("replays, deduplicates events, and resumes identically after serialization", () => {
    let journal: Journal = { initial: initial(), events: [] };
    journal = append(journal, { id: "1", type: "load", parcelId: "p" });
    journal = append(journal, { type: "load", parcelId: "p", id: "1" });
    journal = append(journal, { id: "2", type: "break", sleighId: "s1" });
    const resumed = loadJournal(saveJournal(journal));
    const event = { id: "3", type: "load", parcelId: "q" } as const;
    const continuous = append(journal, event);
    const restored = append(resumed, event);
    expect(replay(restored)).toEqual(replay(continuous));
    expect(replay(restored)).toMatchObject({
      assignments: { p: "s1", q: "s2" }, failed: ["s1"], loaded: ["p", "q"], shipped: [],
    });
    const shipped = append(restored, { id: "4", type: "ship", parcelId: "q" });
    expect(replay(shipped).shipped).toEqual(["q"]);
    expect(restored.events).toHaveLength(4);
    shipped.initial.parcels[0]!.id = "changed";
    expect(restored.initial.parcels[0]!.id).toBe("p");
  });

  it("rejects inapplicable and conflicting events without mutating input", () => {
    const journal: Journal = { initial: initial(), events: [] };
    for (const event of [
      { id: "x", type: "ship", parcelId: "p" },
      { id: "x", type: "load", parcelId: "free" },
      { id: "x", type: "load", parcelId: "unknown" },
      { id: "x", type: "break", sleighId: "unknown" },
    ] as const) {
      expect(() => append(journal, event)).toThrow();
      expect(journal.events).toEqual([]);
    }
    const loaded = append(journal, { id: "x", type: "load", parcelId: "p" });
    expect(() => append(loaded, { id: "x", type: "load", parcelId: "q" })).toThrow();
    expect(() => append(loaded, { id: "y", type: "load", parcelId: "p" })).toThrow();
    const broken = append(loaded, { id: "break", type: "break", sleighId: "s1" });
    expect(() => append(broken, { id: "ship", type: "ship", parcelId: "p" })).toThrow();
  });

  it("validates entire direct and serialized journals", () => {
    const bad = [
      { initial: initial(), events: [{ id: "a", type: "load", parcelId: "p", extra: 1 }] },
      { initial: initial(), events: [{ id: "", type: "break", sleighId: "s1" }] },
      { initial: initial(), events: [{ id: "a", type: "ship", parcelId: "p" }] },
      { initial: initial(), events: [], extra: true },
    ];
    for (const value of bad) {
      expect(() => replay(value as Journal)).toThrow();
      expect(() => loadJournal(JSON.stringify(value))).toThrow();
      expect(() => saveJournal(value as Journal)).toThrow();
    }
    expect(() => loadJournal("{")).toThrow();
  });
});
