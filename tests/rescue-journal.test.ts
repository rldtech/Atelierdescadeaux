import { describe, expect, it } from "vitest";
import { append, load, loadJournal, replay, save, saveJournal, type Event, type Journal } from "../src/rescue-journal.js";

function journal(): Journal {
  return {
    initial: {
      parcels: [
        { id: "__proto__", destination: "FR", weight: 1, priority: 1 },
        { id: "free", destination: "FR", weight: 1, priority: 0 },
      ],
      sleighs: [{ id: "s", capacity: 2, destinations: ["FR"] }],
      assignments: JSON.parse('{"__proto__":"s"}'),
      failed: [], loaded: [], shipped: [],
    },
    events: [],
  };
}

describe("journal persistence", () => {
  it("round-trips states including special assignment keys and independent nested values", () => {
    const initial = journal().initial;
    const restored = load(save(initial));
    expect(restored).toEqual(initial);
    expect(Object.hasOwn(restored.assignments, "__proto__")).toBe(true);
    expect(restored.assignments["__proto__"]).toBe("s");
    restored.parcels[0]!.id = "other";
    restored.sleighs[0]!.destinations.push("DE");
    restored.assignments["__proto__"] = "other";
    expect(initial.parcels[0]!.id).toBe("__proto__");
    expect(initial.sleighs[0]!.destinations).toEqual(["FR"]);
    expect(initial.assignments["__proto__"]).toBe("s");
  });

  it("resumes a journal with the same result as uninterrupted execution", () => {
    const initial = journal();
    const loaded = append(initial, { id: "l", type: "load", parcelId: "__proto__" });
    const recovered = loadJournal(saveJournal(loaded));
    const ship = { id: "s", type: "ship", parcelId: "__proto__" } as const;
    expect(replay(append(recovered, ship))).toEqual(replay(append(loaded, ship)));
    recovered.events[0]!.id = "changed";
    recovered.initial.sleighs[0]!.destinations.push("DE");
    expect(loaded.events[0]!.id).toBe("l");
    expect(loaded.initial.sleighs[0]!.destinations).toEqual(["FR"]);
  });

  it("persists validated non-enumerable fields and assignments", () => {
    const original = journal();
    Object.defineProperty(original.initial.parcels[0]!, "id", { enumerable: false });
    Object.defineProperty(original.initial.assignments, "__proto__", { enumerable: false });
    const event = { id: "l", type: "load", parcelId: "__proto__" } as const;
    Object.defineProperty(event, "parcelId", { enumerable: false });
    original.events.push(event);
    expect(load(save(original.initial))).toEqual(journal().initial);
    expect(replay(loadJournal(saveJournal(original))).loaded).toEqual(["__proto__"]);
  });

  it("rejects invalid JSON, state, journal shape, events and event preconditions", () => {
    expect(() => load("{")).toThrow();
    expect(() => loadJournal("{")).toThrow();
    const invalidState = { ...journal().initial, extra: true };
    expect(() => save(invalidState)).toThrow();
    expect(() => load(JSON.stringify({ ...journal().initial, extra: true }))).toThrow();
    const invalidJournals = [
      { ...journal(), extra: true },
      { initial: journal().initial },
      { ...journal(), events: [{ id: "x", type: "load", parcelId: "free" }] },
      { ...journal(), events: [{ id: "x", type: "ship", parcelId: "__proto__" }] },
      { ...journal(), events: [{ id: "x", type: "load", parcelId: "__proto__", extra: true }] },
      { ...journal(), initial: { ...journal().initial, shipped: ["free"] } },
    ] as unknown as Journal[];
    for (const invalid of invalidJournals) {
      expect(() => replay(invalid)).toThrow();
      expect(() => saveJournal(invalid)).toThrow();
      expect(() => loadJournal(JSON.stringify(invalid))).toThrow();
    }
  });

  it("rejects hidden and symbol fields and extra array properties", () => {
    const hidden = journal();
    Object.defineProperty(hidden, "extra", { value: true });
    const symbol = journal();
    Object.defineProperty(symbol.events, "extra", { value: true });
    const event = { id: "e", type: "break", sleighId: "s", [Symbol("extra")]: true } as Event;
    const extraEvent = { ...journal(), events: [event] };
    for (const invalid of [hidden, symbol, extraEvent]) {
      expect(() => replay(invalid)).toThrow();
      expect(() => saveJournal(invalid)).toThrow();
      expect(() => append(invalid, { id: "new", type: "break", sleighId: "s" })).toThrow();
    }
  });
});
