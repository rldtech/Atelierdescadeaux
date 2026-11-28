import { describe, expect, it } from "vitest";
import { planSlots } from "../src/tour/slots";
import type { DeliveryRequest, DeliveryWindow } from "../src/tour/types";

describe("planSlots", () => {
  it("uses UTC intersections, tie-breaking, capacity and request order without mutation", () => {
    const windows: DeliveryWindow[] = [
      { id: "z", day: 1, startMinute: 60, endMinute: 120, offsetMinutes: 60, capacity: 1 },
      { id: "a", day: 1, startMinute: 0, endMinute: 60, offsetMinutes: 0, capacity: 2 },
      { id: "empty", day: 1, startMinute: 0, endMinute: 60, offsetMinutes: 0, capacity: 0 },
    ];
    const requests: DeliveryRequest[] = [
      { id: "a", earliestUtc: 1430, latestUtc: 1500, durationMinutes: 60 },
      { id: "b", earliestUtc: 1430, latestUtc: 1500, durationMinutes: 60 },
      { id: "c", earliestUtc: 1430, latestUtc: 1500, durationMinutes: 60 },
      { id: "d", earliestUtc: 1500, latestUtc: 1501, durationMinutes: 1 },
    ];
    windows.forEach(Object.freeze); requests.forEach(Object.freeze);
    Object.freeze(windows); Object.freeze(requests);
    expect(planSlots(windows, requests)).toEqual({ ok: true, value: {
      assignments: [
        { requestId: "a", windowId: "a", startUtc: 1440 },
        { requestId: "b", windowId: "a", startUtc: 1440 },
        { requestId: "c", windowId: "z", startUtc: 1440 },
      ], unassigned: ["d"],
    } });
  });

  it("validates all inputs before duplicates and keeps ID scopes separate", () => {
    const w: DeliveryWindow = { id: "x", day: 0, startMinute: 0, endMinute: 1, offsetMinutes: 840, capacity: 1 };
    const r: DeliveryRequest = { id: "x", earliestUtc: -840, latestUtc: -839, durationMinutes: 1 };
    expect(planSlots([w], [r])).toEqual({ ok: true, value: { assignments: [{ requestId: "x", windowId: "x", startUtc: -840 }], unassigned: [] } });
    expect(planSlots([w, w], [{ ...r, durationMinutes: 0 }])).toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(planSlots([w, w], [r])).toEqual({ ok: false, code: "DUPLICATE_ID" });
    expect(planSlots([w], [r, r])).toEqual({ ok: false, code: "DUPLICATE_ID" });
    expect(planSlots([w], new Array(1))).toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(planSlots([{ ...w, day: 1.5 }], [])).toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(planSlots([{ ...w, id: " x" }], [])).toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(planSlots(null as unknown as DeliveryWindow[], [])).toEqual({ ok: false, code: "INVALID_INPUT" });
  });
});
