import { describe, expect, it } from "vitest";
import { assignPermits } from "../src/tour/permits";

describe("assignPermits", () => {
  it("uses the earliest expiration, then id, including date boundaries without mutating input", () => {
    const permits = [
      { id: "z", zone: "north", beginsDay: 0, endsDay: 8, entries: 1 },
      { id: "b", zone: "north", beginsDay: 2, endsDay: 5, entries: 1 },
      { id: "a", zone: "north", beginsDay: 2, endsDay: 5, entries: 1 },
    ].map(value => Object.freeze(value));
    const crossings = [
      { id: "a", zone: "north", day: 2 },
      { id: "2", zone: "north", day: 5 },
      { id: "3", zone: "north", day: 8 },
      { id: "4", zone: "north", day: 8 },
    ].map(value => Object.freeze(value));
    Object.freeze(permits); Object.freeze(crossings);
    expect(assignPermits(permits, crossings)).toEqual({ ok: true, value: {
      crossings: [
        { crossingId: "a", permitId: "a" }, { crossingId: "2", permitId: "b" },
        { crossingId: "3", permitId: "z" },
      ],
      rejected: ["4"], remaining: [
        { permitId: "z", entries: 0 }, { permitId: "b", entries: 0 }, { permitId: "a", entries: 0 },
      ],
    } });
  });

  it("validates all inputs before reporting duplicates", () => {
    const p = { id: "x", zone: "z", beginsDay: 0, endsDay: 1, entries: 1 };
    expect(assignPermits([p, p], [{ id: "bad ", zone: "z", day: 0 }])).toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(assignPermits([p, p], [])).toEqual({ ok: false, code: "DUPLICATE_ID" });
    expect(assignPermits([null] as never, [])).toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(assignPermits(new Array(1), [])).toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(assignPermits([], [])).toEqual({ ok: true, value: { crossings: [], rejected: [], remaining: [] } });
  });
});
