import { describe, expect, it } from "vitest";
import { planSlots } from "../src/tour/slots";
import type { DeliveryRequest, DeliveryWindow } from "../src/tour/types";

const window = (id: string, changes: Partial<DeliveryWindow> = {}): DeliveryWindow => ({
  id, day: 0, startMinute: 60, endMinute: 120, offsetMinutes: 60, capacity: 1, ...changes,
});
const request = (id: string, changes: Partial<DeliveryRequest> = {}): DeliveryRequest => ({
  id, earliestUtc: 0, latestUtc: 60, durationMinutes: 60, ...changes,
});

describe("planSlots", () => {
  it("uses UTC intersections, earliest start, id ties, capacity and input order", () => {
    const windows = [window("z"), window("a", { capacity: 2 }), window("early", {
      startMinute: 0, endMinute: 60, offsetMinutes: 60,
    })];
    const requests = [request("same", { earliestUtc: -60, latestUtc: 0 }),
      request("a"), request("b"), request("c"), request("d")];
    const before = structuredClone({ windows, requests });
    expect(planSlots(windows, requests)).toEqual({ ok: true, value: {
      assignments: [
        { requestId: "same", windowId: "early", startUtc: -60 },
        { requestId: "a", windowId: "a", startUtc: 0 },
        { requestId: "b", windowId: "a", startUtc: 0 },
        { requestId: "c", windowId: "z", startUtc: 0 },
      ], unassigned: ["d"],
    } });
    expect({ windows, requests }).toEqual(before);
    expect(planSlots([], [request("x")])).toEqual({ ok: true, value: { assignments: [], unassigned: ["x"] } });
  });

  it("does not fit requests that overrun an intersection", () => {
    expect(planSlots([window("a")], [request("a", { earliestUtc: 1 })]))
      .toEqual({ ok: true, value: { assignments: [], unassigned: ["a"] } });
  });

  it("validates both arrays fully before checking duplicates separately", () => {
    const duplicate = [window("x"), window("x")];
    expect(planSlots(duplicate, [request("x")])).toEqual({ ok: false, code: "DUPLICATE_ID" });
    expect(planSlots(duplicate, [request("a", { durationMinutes: 0 })]))
      .toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(planSlots([window("x")], [request("x")])).toMatchObject({ ok: true });
    expect(planSlots([window("x", { startMinute: 120 })], []))
      .toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(planSlots([], [request("a", { latestUtc: 0 })]))
      .toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(planSlots(new Array(1), [])).toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(planSlots([], null as unknown as DeliveryRequest[])).toEqual({ ok: false, code: "INVALID_INPUT" });
  });

  it("rejects arrays masquerading as windows or requests without masking unexpected errors", () => {
    const arrayWindow = Object.assign([], window("x"));
    const arrayRequest = Object.assign([], request("x"));
    expect(planSlots([arrayWindow], [])).toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(planSlots([window("a"), window("a")], [arrayRequest]))
      .toEqual({ ok: false, code: "INVALID_INPUT" });
    const brokenWindow = { ...window("x"), get day(): number { throw new Error("broken window"); } };
    const brokenRequest = { ...request("x"), get durationMinutes(): number { throw new Error("broken request"); } };
    expect(() => planSlots([brokenWindow], [])).toThrow("broken window");
    expect(() => planSlots([], [brokenRequest])).toThrow("broken request");
  });
});
