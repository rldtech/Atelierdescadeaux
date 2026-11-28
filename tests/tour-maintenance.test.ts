import { describe, expect, it } from "vitest";
import { inspectMaintenance } from "../src/tour/maintenance";

describe("inspectMaintenance", () => {
  it("handles strict distance boundaries and optional components", () => {
    const parts = [
      { id: "equal", intervalKm: 100, sinceServiceKm: 90, mandatory: true },
      { id: "due", intervalKm: 100, sinceServiceKm: 91, mandatory: false },
      { id: "late", intervalKm: 100, sinceServiceKm: 101, mandatory: false },
    ].map(value => Object.freeze(value));
    Object.freeze(parts);
    expect(inspectMaintenance(parts, 10)).toEqual({ ok: true, value: {
      parts: [{ id: "equal", remainingKm: 10, status: "ok" },
        { id: "due", remainingKm: 9, status: "due" }, { id: "late", remainingKm: 0, status: "overdue" }],
      departureAllowed: true,
    } });
    expect(inspectMaintenance([{ ...parts[1]!, mandatory: true }], 10)).toEqual({ ok: true, value: {
      parts: [{ id: "due", remainingKm: 9, status: "due" }], departureAllowed: false,
    } });
    expect(inspectMaintenance([{ id: "edge", intervalKm: 10, sinceServiceKm: 10, mandatory: true }], 0)).toEqual({
      ok: true, value: { parts: [{ id: "edge", remainingKm: 0, status: "ok" }], departureAllowed: true },
    });
  });

  it("validates all fields before reporting duplicates", () => {
    const part = { id: "p", intervalKm: 1, sinceServiceKm: 0, mandatory: true };
    expect(inspectMaintenance([part, part, { ...part, id: "x", mandatory: 1 } as never], 0)).toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(inspectMaintenance([part, part], 0)).toEqual({ ok: false, code: "DUPLICATE_ID" });
    expect(inspectMaintenance([part], Number.MAX_SAFE_INTEGER + 1)).toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(inspectMaintenance(new Array(1), 0)).toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(inspectMaintenance([], 0)).toEqual({ ok: true, value: { parts: [], departureAllowed: true } });
  });
});
