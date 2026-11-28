import { describe, expect, it } from "vitest";
import { append, replay } from "../src/rescue-replay.js";
import type { Event, Journal } from "../src/rescue-replay.js";
import type { State } from "../src/rescue-types.js";

function initial(): State {
  return {
    parcels: [
      { id: "p1", destination: "FR", weight: 2, priority: 1 },
      { id: "p2", destination: "FR", weight: 3, priority: 2 },
      { id: "p3", destination: "DE", weight: 1, priority: 3 },
    ],
    sleighs: [
      { id: "a", capacity: 5, destinations: ["FR"] },
      { id: "b", capacity: 5, destinations: ["FR", "DE"] },
    ],
    assignments: { p1: "a", p2: "a" },
    failed: [],
    loaded: [],
    shipped: [],
  };
}

describe("rescue replay", () => {
  it("applies events in order and leaves loaded parcels on a broken sleigh", () => {
    const journal: Journal = {
      initial: initial(),
      events: [
        { id: "1", type: "load", parcelId: "p1" },
        { id: "2", type: "break", sleighId: "a" },
        { id: "3", type: "load", parcelId: "p2" },
        { id: "4", type: "ship", parcelId: "p2" },
      ],
    };
    const before = structuredClone(journal);
    const state = replay(journal);
    expect(state.assignments).toEqual({ p1: "a", p2: "b", p3: "b" });
    expect(state.failed).toEqual(["a"]);
    expect(state.loaded).toEqual(["p1", "p2"]);
    expect(state.shipped).toEqual(["p2"]);
    expect(journal).toEqual(before);
    state.sleighs[0]!.destinations.push("XX");
    state.parcels[0]!.id = "changed";
    state.assignments.p1 = "b";
    expect(journal).toEqual(before);
  });

  it("ignores identical IDs regardless of key order, but rejects conflicting reuse", () => {
    const first = { id: "x", type: "load", parcelId: "p1" } as const;
    const same = { parcelId: "p1", type: "load", id: "x" } as const;
    const journal: Journal = { initial: initial(), events: [first, same] };
    expect(replay(journal).loaded).toEqual(["p1"]);
    expect(append(journal, same).events).toEqual([first, same]);
    expect(() => replay({ ...journal, events: [...journal.events, { id: "x", type: "load", parcelId: "p2" }] })).toThrow();
    expect(() => append(journal, { id: "x", type: "ship", parcelId: "p1" })).toThrow();
  });

  it("returns an independent journal and checks applicability immediately", () => {
    const journal: Journal = { initial: initial(), events: [] };
    const event: Event = { id: "1", type: "load", parcelId: "p1" };
    const result = append(journal, event);
    expect(replay(result).loaded).toEqual(["p1"]);
    result.initial.sleighs[0]!.destinations.push("XX");
    result.initial.assignments.p1 = "b";
    result.events[0]!.id = "changed";
    expect(journal).toEqual({ initial: initial(), events: [] });
    expect(event.id).toBe("1");
    expect(() => append(journal, { id: "2", type: "ship", parcelId: "p1" })).toThrow();
    expect(journal.events).toEqual([]);
  });

  it("rejects unknown, unassigned, already loaded, shipped or failed-sleigh operations", () => {
    const journal: Journal = { initial: initial(), events: [] };
    const invalid: Event[][] = [
      [{ id: "x", type: "break", sleighId: "missing" }],
      [{ id: "x", type: "load", parcelId: "missing" }],
      [{ id: "x", type: "load", parcelId: "p3" }],
      [{ id: "x", type: "ship", parcelId: "p1" }],
      [{ id: "x", type: "load", parcelId: "p1" }, { id: "y", type: "load", parcelId: "p1" }],
      [{ id: "x", type: "load", parcelId: "p1" }, { id: "y", type: "ship", parcelId: "p1" }, { id: "z", type: "ship", parcelId: "p1" }],
      [{ id: "x", type: "load", parcelId: "p1" }, { id: "y", type: "break", sleighId: "a" }, { id: "z", type: "ship", parcelId: "p1" }],
    ];
    for (const events of invalid) {
      expect(() => replay({ ...journal, events })).toThrow();
    }
    expect(journal).toEqual({ initial: initial(), events: [] });
  });

  it("rejects malformed journals and events even when the event id is already known", () => {
    const valid = { initial: initial(), events: [{ id: "x", type: "load", parcelId: "p1" }] };
    const malformed: unknown[] = [
      null, { ...valid, extra: true }, { ...valid, events: {} },
      { ...valid, events: [{ id: "", type: "break", sleighId: "a" }] },
      { ...valid, events: [{ id: "x", type: "unknown", parcelId: "p1" }] },
      { ...valid, events: [...valid.events, { id: "x", type: "load", parcelId: "p1", extra: true }] },
      { ...valid, events: [{ id: "x", type: "break" }] },
      { ...valid, events: [null] },
      { ...valid, events: [Object.assign(new Date(), { id: "x", type: "load", parcelId: "p1" })] },
    ];
    for (const value of malformed) expect(() => replay(value as Journal)).toThrow();
  });

  it("does not mistake inherited object keys for parcel assignments", () => {
    const state = initial();
    state.parcels.push({ id: "toString", destination: "FR", weight: 1, priority: 1 });
    expect(() => append({ initial: state, events: [] }, {
      id: "__proto__", type: "load", parcelId: "toString",
    })).toThrow();
    const journal = append({ initial: state, events: [] }, {
      id: "__proto__", type: "load", parcelId: "p1",
    });
    expect(replay(journal).loaded).toEqual(["p1"]);
  });
});
