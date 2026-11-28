import { describe, expect, it } from "vitest";
import { planSlots } from "../src/tour/slots";
import type { DeliveryRequest, DeliveryWindow } from "../src/tour/types";

const window = (id: string, overrides: Partial<DeliveryWindow> = {}): DeliveryWindow => ({
  id, day: 0, startMinute: 60, endMinute: 180, offsetMinutes: 0, capacity: 1, ...overrides,
});
const request = (id: string, overrides: Partial<DeliveryRequest> = {}): DeliveryRequest => ({
  id, earliestUtc: 0, latestUtc: 200, durationMinutes: 60, ...overrides,
});

describe("planSlots", () => {
  it("uses UTC intersections, earliest starts, lexical ties, and capacity in request order", () => {
    const windows = [
      window("z", { day: 1, startMinute: 0, endMinute: 120, offsetMinutes: 840, capacity: 2 }),
      window("b", { startMinute: 100, offsetMinutes: 40 }),
      window("A"),
      window("zero", { startMinute: 0, capacity: 0 }),
    ];
    const requests = [
      request("first", { earliestUtc: 60, latestUtc: 120 }),
      request("second", { earliestUtc: 60, latestUtc: 120 }),
      request("third", { earliestUtc: 60, latestUtc: 120 }),
      request("fourth", { earliestUtc: 60, latestUtc: 120 }),
      request("miss", { earliestUtc: 180, latestUtc: 181, durationMinutes: 1 }),
    ];
    const original = structuredClone({ windows, requests });
    expect(planSlots(windows, requests)).toEqual({
      ok: true,
      value: {
        assignments: [
          { requestId: "first", windowId: "A", startUtc: 60 },
          { requestId: "second", windowId: "b", startUtc: 60 },
        ],
        unassigned: ["third", "fourth", "miss"],
      },
    });
    expect({ windows, requests }).toEqual(original);
  });

  it("permits overlapping assignments and exactly fitting semi-open intervals", () => {
    expect(planSlots(
      [window("later"), window("early", { day: 1, startMinute: 0, endMinute: 120, offsetMinutes: 840, capacity: 2 })],
      [request("1", { earliestUtc: 600, latestUtc: 720, durationMinutes: 120 }),
        request("2", { earliestUtc: 600, latestUtc: 720, durationMinutes: 120 }),
        request("3", { earliestUtc: 600, latestUtc: 720, durationMinutes: 1 })],
    )).toEqual({ ok: true, value: {
      assignments: [
        { requestId: "1", windowId: "early", startUtc: 600 },
        { requestId: "2", windowId: "early", startUtc: 600 },
      ],
      unassigned: ["3"],
    } });
  });

  it("prefers an earlier UTC start over a lexically smaller id", () => {
    expect(planSlots(
      [window("A", { startMinute: 90 }), window("z", { startMinute: 30, offsetMinutes: 20 })],
      [request("r", { earliestUtc: 20, latestUtc: 100, durationMinutes: 10 })],
    )).toEqual({ ok: true, value: {
      assignments: [{ requestId: "r", windowId: "z", startUtc: 20 }],
      unassigned: [],
    } });
  });

  it("accepts empty inputs, endpoint limits, and identifiers shared across arrays", () => {
    expect(planSlots([], [])).toEqual({ ok: true, value: { assignments: [], unassigned: [] } });
    expect(planSlots(
      [window("same", { day: 365, startMinute: 0, endMinute: 1440, offsetMinutes: -720, capacity: 100 })],
      [request("same", { earliestUtc: -1440, latestUtc: 530000, durationMinutes: 1440 })],
    )).toEqual({ ok: true, value: {
      assignments: [{ requestId: "same", windowId: "same", startUtc: 526320 }],
      unassigned: [],
    } });
  });

  it("validates all inputs before reporting duplicate ids", () => {
    expect(planSlots([window("a"), window("a")], [request("bad", { durationMinutes: 0 })]))
      .toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(planSlots([window("a"), window("a")], [])).toEqual({ ok: false, code: "DUPLICATE_ID" });
    expect(planSlots([], [request("a"), request("a")])).toEqual({ ok: false, code: "DUPLICATE_ID" });
  });

  it("rejects malformed runtime inputs and invalid bounds", () => {
    const invalidWindows: unknown[] = [
      null, {}, window(" id"), window("x", { day: 366 }), window("x", { day: 0.5 }),
      window("x", { startMinute: 180 }), window("x", { endMinute: 1441 }),
      window("x", { offsetMinutes: -721 }), window("x", { capacity: 101 }),
    ];
    const invalidRequests: unknown[] = [
      null, {}, request(""), request("x", { earliestUtc: -1441 }),
      request("x", { latestUtc: 530001 }), request("x", { latestUtc: 0 }),
      request("x", { durationMinutes: 1441 }), request("x", { durationMinutes: NaN }),
    ];
    for (const value of invalidWindows) {
      expect(planSlots([value] as DeliveryWindow[], [])).toEqual({ ok: false, code: "INVALID_INPUT" });
    }
    for (const value of invalidRequests) {
      expect(planSlots([], [value] as DeliveryRequest[])).toEqual({ ok: false, code: "INVALID_INPUT" });
    }
    expect(planSlots(null as unknown as DeliveryWindow[], [])).toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(planSlots([], new Array(1))).toEqual({ ok: false, code: "INVALID_INPUT" });
  });
});
