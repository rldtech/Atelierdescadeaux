import { describe, expect, it } from "vitest";
import { assignPermits } from "../src/tour/permits";
import type { BorderCrossing, BorderPermit } from "../src/tour/types";

const permit = (id: string, changes: Partial<BorderPermit> = {}): BorderPermit => ({
  id, zone: "north", beginsDay: 0, endsDay: 10, entries: 1, ...changes,
});
const crossing = (id: string, changes: Partial<BorderCrossing> = {}): BorderCrossing => ({
  id, zone: "north", day: 5, ...changes,
});

describe("assignPermits", () => {
  it("uses earliest expiry then lexicographic ID, respecting inclusive days and capacities", () => {
    const permits = Object.freeze([
      Object.freeze(permit("long", { endsDay: 20 })),
      Object.freeze(permit("z", { beginsDay: 5, endsDay: 5 })),
      Object.freeze(permit("A", { beginsDay: 5, endsDay: 5 })),
      Object.freeze(permit("empty", { endsDay: 5, entries: 0 })),
      Object.freeze(permit("other", { zone: "south", entries: 2 })),
    ]);
    const crossings = Object.freeze([
      Object.freeze(crossing("A")), Object.freeze(crossing("second")), Object.freeze(crossing("third")),
      Object.freeze(crossing("fourth")), Object.freeze(crossing("south", { zone: "south", day: 10 })),
      Object.freeze(crossing("late", { zone: "south", day: 11 })),
    ]);
    expect(assignPermits(permits as unknown as BorderPermit[], crossings as unknown as BorderCrossing[])).toEqual({
      ok: true,
      value: {
        crossings: [
          { crossingId: "A", permitId: "A" },
          { crossingId: "second", permitId: "z" },
          { crossingId: "third", permitId: "long" },
          { crossingId: "south", permitId: "other" },
        ],
        rejected: ["fourth", "late"],
        remaining: [
          { permitId: "long", entries: 0 }, { permitId: "z", entries: 0 },
          { permitId: "A", entries: 0 }, { permitId: "empty", entries: 0 },
          { permitId: "other", entries: 1 },
        ],
      },
    });
    expect(assignPermits([], [])).toEqual({ ok: true, value: { crossings: [], rejected: [], remaining: [] } });
  });

  it("validates both arrays completely before detecting duplicates", () => {
    const invalidPermits: unknown[] = [
      null, {}, permit(" x"), permit("x", { zone: "north " }),
      permit("x", { beginsDay: -1 }), permit("x", { beginsDay: 11 }),
      permit("x", { endsDay: 100_001 }), permit("x", { entries: 1_001 }),
      permit("x", { entries: 0.5 }),
    ];
    for (const bad of invalidPermits) {
      expect(assignPermits([permit("a"), permit("a"), bad] as BorderPermit[], []))
        .toEqual({ ok: false, code: "INVALID_INPUT" });
    }
    for (const bad of [null, {}, crossing("x", { zone: "" }), crossing("x", { day: NaN }), crossing("x", { day: 100_001 })]) {
      expect(assignPermits([permit("a"), permit("a")], [bad] as BorderCrossing[]))
        .toEqual({ ok: false, code: "INVALID_INPUT" });
    }
    expect(assignPermits(new Array(1), [])).toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(assignPermits([], new Array(1))).toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(assignPermits([], null as unknown as BorderCrossing[])).toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(assignPermits([permit("a"), permit("a")], [])).toEqual({ ok: false, code: "DUPLICATE_ID" });
    expect(assignPermits([], [crossing("a"), crossing("a")])).toEqual({ ok: false, code: "DUPLICATE_ID" });
  });
});
