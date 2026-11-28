import { describe, expect, it } from "vitest";
import { simulateBattery } from "../src/tour/charging";

describe("simulateBattery", () => {
  it("caps recharge and stops before an unaffordable leg", () => {
    const legs = [
      { id: "a", consumption: 4, chargeAfter: 20 },
      { id: "b", consumption: 10, chargeAfter: 2 },
      { id: "c", consumption: 3, chargeAfter: 10 },
      { id: "d", consumption: 0, chargeAfter: 1 },
    ];
    const snapshot = structuredClone(legs);
    expect(simulateBattery(legs, 10, 4)).toEqual({ ok: true, value: {
      completed: [{ id: "a", before: 4, after: 10 }, { id: "b", before: 10, after: 2 }],
      stoppedAt: "c", finalCharge: 2,
    } });
    expect(legs).toEqual(snapshot);
  });
  it("validates every leg before simulation and checks duplicates before stopping", () => {
    const leg = { id: "a", consumption: 1, chargeAfter: 0 };
    expect(simulateBattery([leg, leg], 0, 0)).toEqual({ ok: false, code: "DUPLICATE_ID" });
    expect(simulateBattery([leg, leg, { ...leg, id: "b", chargeAfter: -1 }], 0, 0)).toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(simulateBattery([], 0, 1)).toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(simulateBattery([], 0, 0)).toEqual({ ok: true, value: { completed: [], stoppedAt: null, finalCharge: 0 } });
  });
  it("rejects an array masquerading as a leg", () => {
    const leg = { id: "a", consumption: 1, chargeAfter: 0 };
    expect(simulateBattery([leg, leg, Object.assign([], leg)], 0, 0)).toEqual({ ok: false, code: "INVALID_INPUT" });
  });
});
