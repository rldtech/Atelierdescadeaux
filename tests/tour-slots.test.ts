import { describe, expect, it } from "vitest";
import { planSlots } from "../src/tour/slots.js";
import type { DeliveryRequest, DeliveryWindow } from "../src/tour/types.js";

const window = (overrides: Partial<DeliveryWindow> = {}): DeliveryWindow => ({
  id: "w", day: 0, startMinute: 60, endMinute: 120, offsetMinutes: 0, capacity: 1,
  ...overrides,
});
const request = (overrides: Partial<DeliveryRequest> = {}): DeliveryRequest => ({
  id: "r", earliestUtc: 0, latestUtc: 200, durationMinutes: 30,
  ...overrides,
});
const invalid = { ok: false, code: "INVALID_INPUT" };

describe("planSlots", () => {
  it("chooses earliest UTC start, then the lexicographically smallest ID, consuming capacity but allowing overlap", () => {
    const windows = [
      window({ id: "z", startMinute: 100, endMinute: 200, capacity: 2 }),
      window({ id: "b", startMinute: 60, endMinute: 200, capacity: 2 }),
      window({ id: "a", startMinute: 120, endMinute: 200, offsetMinutes: 60, capacity: 2 }),
      window({ id: "zero", startMinute: 0, endMinute: 200, capacity: 0 }),
    ];
    const requests = Array.from({ length: 5 }, (_, i) => request({ id: `r${i}` }));
    expect(planSlots(windows, requests)).toEqual({
      ok: true,
      value: {
        assignments: [
          { requestId: "r0", windowId: "a", startUtc: 60 },
          { requestId: "r1", windowId: "a", startUtc: 60 },
          { requestId: "r2", windowId: "b", startUtc: 60 },
          { requestId: "r3", windowId: "b", startUtc: 60 },
          { requestId: "r4", windowId: "z", startUtc: 100 },
        ],
        unassigned: [],
      },
    });
  });

  it("fits exactly within half-open interval intersections and preserves request order", () => {
    expect(planSlots([window({ day: 1, startMinute: 0, endMinute: 60, offsetMinutes: 840, capacity: 3 })], [
      request({ id: "miss", earliestUtc: 660, latestUtc: 700, durationMinutes: 1 }),
      request({ id: "exact", earliestUtc: 610, latestUtc: 640, durationMinutes: 30 }),
      request({ id: "too-long", earliestUtc: 610, latestUtc: 639, durationMinutes: 30 }),
      request({ id: "end", earliestUtc: 630, latestUtc: 660, durationMinutes: 30 }),
    ])).toEqual({ ok: true, value: {
      assignments: [
        { requestId: "exact", windowId: "w", startUtc: 610 },
        { requestId: "end", windowId: "w", startUtc: 630 },
      ],
      unassigned: ["miss", "too-long"],
    } });
  });

  it("accepts inclusive numerical bounds, independent ID namespaces, and empty arrays", () => {
    expect(planSlots([], [])).toEqual({ ok: true, value: { assignments: [], unassigned: [] } });
    expect(planSlots([
      window({ id: "same", day: 365, startMinute: 0, endMinute: 1440, offsetMinutes: -720, capacity: 100 }),
    ], [request({ id: "same", earliestUtc: -1440, latestUtc: 530000, durationMinutes: 1440 })]))
      .toEqual({ ok: true, value: { assignments: [{ requestId: "same", windowId: "same", startUtc: 526320 }], unassigned: [] } });
  });

  it("does not mutate frozen inputs", () => {
    const windows = Object.freeze([Object.freeze(window({ capacity: 2 }))]);
    const requests = Object.freeze([Object.freeze(request())]);
    expect(planSlots(windows as unknown as DeliveryWindow[], requests as unknown as DeliveryRequest[]).ok).toBe(true);
    expect(windows[0]?.capacity).toBe(2);
  });

  it("validates all input before reporting duplicates, separately per array", () => {
    expect(planSlots([window(), window()], [request({ durationMinutes: 0 })])).toEqual(invalid);
    expect(planSlots([window(), window({ day: -1 })], [request(), request()])).toEqual(invalid);
    expect(planSlots([window(), window()], [])).toEqual({ ok: false, code: "DUPLICATE_ID" });
    expect(planSlots([], [request(), request()])).toEqual({ ok: false, code: "DUPLICATE_ID" });
  });

  it("rejects malformed collections, sparse arrays, entries, and missing fields at runtime", () => {
    expect(planSlots(null as unknown as DeliveryWindow[], [])).toEqual(invalid);
    expect(planSlots([], {} as DeliveryRequest[])).toEqual(invalid);
    expect(planSlots(new Array<DeliveryWindow>(1), [])).toEqual(invalid);
    expect(planSlots([], [null as unknown as DeliveryRequest])).toEqual(invalid);
    expect(planSlots([{} as DeliveryWindow], [])).toEqual(invalid);
  });

  it.each([
    ["id", ""], ["id", " x"], ["id", "x "], ["id", 1],
    ["day", -1], ["day", 366], ["day", 0.5], ["day", NaN],
    ["startMinute", -1], ["startMinute", 1440], ["endMinute", 60], ["endMinute", 1441],
    ["offsetMinutes", -721], ["offsetMinutes", 841], ["offsetMinutes", Infinity],
    ["capacity", -1], ["capacity", 101], ["capacity", 1.5], ["capacity", "1"],
  ])("rejects invalid window %s = %s", (key, value) => {
    expect(planSlots([{ ...window(), [key]: value }], [])).toEqual(invalid);
  });

  it.each([
    ["id", ""], ["id", " r"], ["earliestUtc", -1441], ["earliestUtc", 200],
    ["latestUtc", 530001], ["latestUtc", 0], ["latestUtc", 1.5],
    ["durationMinutes", 0], ["durationMinutes", 1441], ["durationMinutes", Number.MAX_SAFE_INTEGER + 1],
    ["durationMinutes", null],
  ])("rejects invalid request %s = %s", (key, value) => {
    expect(planSlots([], [{ ...request(), [key]: value }])).toEqual(invalid);
  });
});
