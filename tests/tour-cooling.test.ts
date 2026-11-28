import { describe, expect, it } from "vitest";
import { monitorCooling } from "../src/tour/cooling";
import type { TemperatureSample } from "../src/tour/types";

describe("monitorCooling", () => {
  it("sorts by minute and id, resets streaks at inclusive boundaries and preserves input", () => {
    const samples = [
      { id: "z", minute: 2, temperatureC: 11 },
      { id: "b", minute: 1, temperatureC: -1 },
      { id: "a", minute: 1, temperatureC: 11 },
      { id: "c", minute: 3, temperatureC: 10 },
      { id: "d", minute: 4, temperatureC: 0 },
      { id: "e", minute: 5, temperatureC: -1 },
    ];
    const before = structuredClone(samples);
    expect(monitorCooling(samples, 0, 10, 2)).toEqual({ ok: true, value: {
      samples: [
        { id: "a", outside: true, consecutive: 1, alert: false },
        { id: "b", outside: true, consecutive: 2, alert: true },
        { id: "z", outside: true, consecutive: 3, alert: true },
        { id: "c", outside: false, consecutive: 0, alert: false },
        { id: "d", outside: false, consecutive: 0, alert: false },
        { id: "e", outside: true, consecutive: 1, alert: false },
      ], firstAlertId: "b",
    } });
    expect(samples).toEqual(before);
    expect(monitorCooling([], -80, 60, 1))
      .toEqual({ ok: true, value: { samples: [], firstAlertId: null } });
  });

  it("validates all samples and scalar inputs before duplicate IDs", () => {
    const sample = { id: "a", minute: 0, temperatureC: 0 };
    expect(monitorCooling([sample, sample], 0, 0, 1)).toEqual({ ok: false, code: "DUPLICATE_ID" });
    expect(monitorCooling([sample, sample, { ...sample, id: "x", minute: -1 }], 0, 0, 1))
      .toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(monitorCooling([sample, sample], 1, 0, 1)).toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(monitorCooling([sample], -80, 60, 1001)).toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(monitorCooling([null] as unknown as TemperatureSample[], 0, 1, 1))
      .toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(monitorCooling(new Array(1), 0, 1, 1)).toEqual({ ok: false, code: "INVALID_INPUT" });
  });

  it("rejects arrays masquerading as samples without masking unexpected errors", () => {
    const sample = { id: "x", minute: 0, temperatureC: 0 };
    const arraySample = Object.assign([], sample);
    expect(monitorCooling([sample, sample, arraySample], 0, 1, 1))
      .toEqual({ ok: false, code: "INVALID_INPUT" });
    const broken = { ...sample, get minute(): number { throw new Error("broken"); } };
    expect(() => monitorCooling([broken], 0, 1, 1)).toThrow("broken");
  });
});
