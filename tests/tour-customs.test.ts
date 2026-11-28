import { describe, expect, it } from "vitest";
import { assessCustoms } from "../src/tour/customs";
import type { CustomsParcel } from "../src/tour/types";

describe("assessCustoms", () => {
  it("calculates per-parcel duties, exemptions and strict inspection thresholds", () => {
    const parcels: CustomsParcel[] = [
      { id: "gift", zone: "international", category: "gift", valueCents: 5000, weightGrams: 1 },
      { id: "taxed", zone: "international", category: "gift", valueCents: 5001, weightGrams: 1 },
      { id: "food", zone: "regional", category: "food", valueCents: 1, weightGrams: 10001 },
      { id: "edge", zone: "international", category: "food", valueCents: 20000, weightGrams: 10000 },
      { id: "high", zone: "international", category: "toy", valueCents: 20001, weightGrams: 1 },
      { id: "domestic", zone: "domestic", category: "toy", valueCents: 101, weightGrams: 1 },
    ];
    const before = structuredClone(parcels);
    expect(assessCustoms(parcels)).toEqual({ ok: true, value: {
      lines: [
        { id: "gift", dutyCents: 0, inspection: false },
        { id: "taxed", dutyCents: 601, inspection: false },
        { id: "food", dutyCents: 1, inspection: true },
        { id: "edge", dutyCents: 3000, inspection: false },
        { id: "high", dutyCents: 2601, inspection: true },
        { id: "domestic", dutyCents: 2, inspection: false },
      ],
      totalDutyCents: 6205,
    } });
    expect(parcels).toEqual(before);
    expect(assessCustoms([])).toEqual({ ok: true, value: { lines: [], totalDutyCents: 0 } });
  });

  it("validates all input before reporting duplicate ids", () => {
    const valid: CustomsParcel = { id: "x", zone: "domestic", category: "gift", valueCents: 0, weightGrams: 1 };
    expect(assessCustoms([valid, valid])).toEqual({ ok: false, code: "DUPLICATE_ID" });
    expect(assessCustoms([valid, valid, { ...valid, id: "bad " }])).toEqual({ ok: false, code: "INVALID_INPUT" });
    for (const bad of [null, {}, { ...valid, zone: "LOCAL" }, { ...valid, category: "other" },
      { ...valid, valueCents: 1.5 }, { ...valid, weightGrams: 0 }, { ...valid, valueCents: NaN }]) {
      expect(assessCustoms([bad] as CustomsParcel[])).toEqual({ ok: false, code: "INVALID_INPUT" });
    }
    expect(assessCustoms(new Array(1))).toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(assessCustoms(null as unknown as CustomsParcel[])).toEqual({ ok: false, code: "INVALID_INPUT" });
  });

  it("allows the exact total limit, with duplicate errors taking precedence over the limit", () => {
    const parcels: CustomsParcel[] = Array.from({ length: 201 }, (_, i) => ({
      id: String(i), zone: "regional", category: "gift", valueCents: 1_000_000, weightGrams: 1,
    }));
    expect(assessCustoms(parcels.slice(0, 200))).toMatchObject({ ok: true, value: { totalDutyCents: 10_000_000 } });
    expect(assessCustoms(parcels)).toEqual({ ok: false, code: "LIMIT_EXCEEDED" });
    expect(assessCustoms([...parcels, { id: "0", zone: "domestic", category: "gift", valueCents: 0, weightGrams: 1 }]))
      .toEqual({ ok: false, code: "DUPLICATE_ID" });
  });
});
