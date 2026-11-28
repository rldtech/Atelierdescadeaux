import { describe, expect, it } from "vitest";
import { inspectMaintenance } from "../src/tour/maintenance";
import type { MaintenancePart } from "../src/tour/types";

describe("inspectMaintenance", () => {
  it("uses strict boundaries and only mandatory parts prevent departure", () => {
    const parts: MaintenancePart[] = [
      { id: "equal", intervalKm: 100, sinceServiceKm: 90, mandatory: true },
      { id: "due", intervalKm: 100, sinceServiceKm: 95, mandatory: false },
      { id: "overdue", intervalKm: 100, sinceServiceKm: 101, mandatory: false },
    ];
    parts.forEach(Object.freeze); Object.freeze(parts);
    expect(inspectMaintenance(parts, 10)).toEqual({ ok: true, value: { parts: [
      { id: "equal", remainingKm: 10, status: "ok" },
      { id: "due", remainingKm: 5, status: "due" },
      { id: "overdue", remainingKm: 0, status: "overdue" },
    ], departureAllowed: true } });
    expect(inspectMaintenance([{ ...parts[1]!, mandatory: true }], 10)).toEqual({ ok: true, value: {
      parts: [{ id: "due", remainingKm: 5, status: "due" }], departureAllowed: false,
    } });
    expect(inspectMaintenance([{ ...parts[0]!, sinceServiceKm: 100 }], 0)).toEqual({ ok: true, value: {
      parts: [{ id: "equal", remainingKm: 0, status: "ok" }], departureAllowed: true,
    } });
    expect(inspectMaintenance([], 0)).toEqual({ ok: true, value: { parts: [], departureAllowed: true } });
  });

  it("rejects malformed entries before duplicates", () => {
    const part: MaintenancePart = { id: "x", intervalKm: 1, sinceServiceKm: 0, mandatory: false };
    expect(inspectMaintenance([part, part, { ...part, id: "bad", intervalKm: 0 }], 0)).toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(inspectMaintenance([part, part], 0)).toEqual({ ok: false, code: "DUPLICATE_ID" });
    expect(inspectMaintenance([{ ...part, mandatory: 1 as unknown as boolean }], 0)).toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(inspectMaintenance([part], Infinity)).toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(inspectMaintenance(new Array(1), 0)).toEqual({ ok: false, code: "INVALID_INPUT" });
  });
});
