import { describe, expect, it } from "vitest";
import { append, replay, type Event, type Journal } from "../src/rescue-replay.js";

function journal(): Journal {
  return {
    initial: {
      parcels: [
        { id: "p1", destination: "FR", weight: 2, priority: 1 },
        { id: "p2", destination: "FR", weight: 2, priority: 2 },
        { id: "p3", destination: "FR", weight: 1, priority: 3 },
      ],
      sleighs: [
        { id: "s1", capacity: 4, destinations: ["FR"] },
        { id: "s2", capacity: 4, destinations: ["FR"] },
      ],
      assignments: { p1: "s1", p2: "s1" },
      failed: [], loaded: [], shipped: [],
    },
    events: [],
  };
}

describe("replay and append", () => {
  it("applies events in order and keeps loaded parcels on a broken sleigh", () => {
    const original = journal();
    const loaded = append(original, { id: "1", type: "load", parcelId: "p1" });
    const broken = append(loaded, { id: "2", type: "break", sleighId: "s1" });
    const state = replay(broken);
    expect(state.failed).toEqual(["s1"]);
    expect(state.loaded).toEqual(["p1"]);
    expect(state.assignments).toEqual({ p1: "s1", p2: "s2", p3: "s2" });
    expect(() => append(broken, { id: "3", type: "ship", parcelId: "p1" })).toThrow();
    expect(original.events).toEqual([]);
    expect(original.initial.loaded).toEqual([]);
    expect(loaded.events).toHaveLength(1);
  });

  it("ignores identical ids by content, not key order, and rejects conflicting ids", () => {
    const event: Event = { id: "e", type: "load", parcelId: "p1" };
    const first = append(journal(), event);
    const repeated = { parcelId: "p1", type: "load", id: "e" } as const;
    const second = append(first, repeated);
    expect(second.events).toEqual([event]);
    expect(replay({ ...first, events: [event, repeated] }).loaded).toEqual(["p1"]);
    expect(() => append(first, { id: "e", type: "load", parcelId: "p2" })).toThrow();
    expect(() => replay({ ...first, events: [event, { id: "e", type: "ship", parcelId: "p1" }] })).toThrow();
  });

  it("rejects malformed, unknown and inapplicable events without mutation", () => {
    const original = journal();
    const invalid = [
      { id: "", type: "break", sleighId: "s1" },
      { id: "1", type: "break", sleighId: "missing" },
      { id: "1", type: "load", parcelId: "missing" },
      { id: "1", type: "load", parcelId: "p3" },
      { id: "1", type: "ship", parcelId: "p1" },
      { id: "1", type: "load", parcelId: "p1", extra: true },
      { id: "1", type: "unknown", parcelId: "p1" },
    ] as unknown as Event[];
    for (const event of invalid) {
      expect(() => append(original, event)).toThrow();
      expect(() => replay({ ...original, events: [event] })).toThrow();
    }
    expect(original).toEqual(journal());
    const loaded = append(original, { id: "1", type: "load", parcelId: "p1" });
    expect(() => append(loaded, { id: "2", type: "load", parcelId: "p1" })).toThrow();
    const shipped = append(loaded, { id: "2", type: "ship", parcelId: "p1" });
    expect(replay(shipped).shipped).toEqual(["p1"]);
    expect(() => append(shipped, { id: "3", type: "ship", parcelId: "p1" })).toThrow();
  });

  it("returns independent copies, including repeated events and nested state", () => {
    const original = journal();
    const event: Event = { id: "1", type: "load", parcelId: "p1" };
    const next = append(original, event);
    event.parcelId = "p2";
    next.initial.parcels[0]!.destination = "changed";
    next.initial.sleighs[0]!.destinations.push("DE");
    next.events[0]!.id = "changed";
    expect(original.initial.parcels[0]!.destination).toBe("FR");
    expect(original.initial.sleighs[0]!.destinations).toEqual(["FR"]);
    expect(event.id).toBe("1");
    const state = replay(original);
    state.assignments.p1 = "s2";
    state.parcels[0]!.id = "changed";
    expect(original.initial.assignments.p1).toBe("s1");
    expect(original.initial.parcels[0]!.id).toBe("p1");
  });

  it("handles parcel ids that collide with object prototype properties", () => {
    const initial = journal().initial;
    initial.parcels = ["__proto__", "constructor", "toString"].map((id) =>
      ({ id, destination: "FR", weight: 1, priority: 1 }));
    initial.assignments = JSON.parse('{"__proto__":"s1","constructor":"s1","toString":"s1"}');
    let result: Journal = { initial, events: [] };
    for (const id of ["__proto__", "constructor", "toString"]) {
      result = append(result, { id, type: "load", parcelId: id });
    }
    expect(replay(result).loaded).toEqual(["__proto__", "constructor", "toString"]);
    expect(Object.hasOwn(result.initial.assignments, "__proto__")).toBe(true);
    expect(result.initial.assignments["__proto__"]).toBe("s1");
    expect(initial.loaded).toEqual([]);
  });
});
