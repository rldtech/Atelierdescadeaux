import { describe, expect, it } from "vitest";
import { assignPermits } from "../src/tour/permits";
import type { BorderCrossing, BorderPermit } from "../src/tour/types";

describe("assignPermits", () => {
  it("uses earliest expiration then lexicographic id, respecting capacities and inclusive days", () => {
    const permits: BorderPermit[] = [
      { id: "z", zone: "north", beginsDay: 1, endsDay: 5, entries: 1 },
      { id: "b", zone: "north", beginsDay: 2, endsDay: 3, entries: 1 },
      { id: "A", zone: "north", beginsDay: 2, endsDay: 3, entries: 1 },
      { id: "unused", zone: "south", beginsDay: 0, endsDay: 100000, entries: 0 },
    ];
    const crossings: BorderCrossing[] = [
      { id: "A", zone: "north", day: 2 },
      { id: "second", zone: "north", day: 3 },
      { id: "third", zone: "north", day: 5 },
      { id: "rejected", zone: "north", day: 5 },
      { id: "wrong-zone", zone: "North", day: 2 },
    ];
    const original = structuredClone({ permits, crossings });
    expect(assignPermits(permits, crossings)).toEqual({ ok: true, value: {
      crossings: [
        { crossingId: "A", permitId: "A" },
        { crossingId: "second", permitId: "b" },
        { crossingId: "third", permitId: "z" },
      ],
      rejected: ["rejected", "wrong-zone"],
      remaining: [
        { permitId: "z", entries: 0 }, { permitId: "b", entries: 0 },
        { permitId: "A", entries: 0 }, { permitId: "unused", entries: 0 },
      ],
    } });
    expect({ permits, crossings }).toEqual(original);
    expect(assignPermits([], [])).toEqual({ ok: true, value: { crossings: [], rejected: [], remaining: [] } });
  });

  it("rejects malformed entries before duplicates, which are checked separately", () => {
    const permit: BorderPermit = { id: "same", zone: "n", beginsDay: 0, endsDay: 1, entries: 1 };
    const crossing: BorderCrossing = { id: "same", zone: "n", day: 0 };
    expect(assignPermits([permit], [crossing])).toMatchObject({ ok: true });
    expect(assignPermits([permit, permit], [crossing])).toEqual({ ok: false, code: "DUPLICATE_ID" });
    expect(assignPermits([permit], [crossing, crossing])).toEqual({ ok: false, code: "DUPLICATE_ID" });
    expect(assignPermits([permit, permit], [{ ...crossing, zone: " n" }])).toEqual({ ok: false, code: "INVALID_INPUT" });
    for (const bad of [null, {}, { ...permit, beginsDay: 2 }, { ...permit, entries: 1001 },
      { ...permit, endsDay: Infinity }, { ...permit, id: "" }]) {
      expect(assignPermits([bad] as BorderPermit[], [])).toEqual({ ok: false, code: "INVALID_INPUT" });
    }
    for (const bad of [null, {}, { ...crossing, day: -1 }, { ...crossing, day: 0.1 }, { ...crossing, zone: "" }]) {
      expect(assignPermits([], [bad] as BorderCrossing[])).toEqual({ ok: false, code: "INVALID_INPUT" });
    }
    expect(assignPermits(new Array(1), [])).toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(assignPermits([], null as unknown as BorderCrossing[])).toEqual({ ok: false, code: "INVALID_INPUT" });
  });
});
