import { describe, expect, it } from "vitest";
import { assessCustoms } from "../src/tour/customs";
import type { CustomsParcel } from "../src/tour/types";

const parcel = (id: string, changes: Partial<CustomsParcel> = {}): CustomsParcel => ({
  id, zone: "regional", category: "gift", valueCents: 5000, weightGrams: 1, ...changes,
});

describe("assessCustoms", () => {
  it("calculates per-parcel rounding, exemptions and strict inspection thresholds without mutation", () => {
    const parcels = [
      parcel("a"),
      parcel("b", { valueCents: 5001 }),
      parcel("c", { zone: "international", category: "toy", valueCents: 20_000 }),
      parcel("d", { zone: "international", category: "food", valueCents: 20_001, weightGrams: 10_000 }),
      parcel("e", { zone: "domestic", category: "food", valueCents: 1, weightGrams: 10_001 }),
    ];
    const before = structuredClone(parcels);
    expect(assessCustoms(parcels)).toEqual({ ok: true, value: {
      lines: [
        { id: "a", dutyCents: 0, inspection: false },
        { id: "b", dutyCents: 251, inspection: false },
        { id: "c", dutyCents: 2600, inspection: false },
        { id: "d", dutyCents: 3001, inspection: true },
        { id: "e", dutyCents: 1, inspection: true },
      ], totalDutyCents: 5853,
    } });
    expect(parcels).toEqual(before);
    expect(assessCustoms([])).toEqual({ ok: true, value: { lines: [], totalDutyCents: 0 } });
  });

  it("validates all input before reporting duplicates or arithmetic limits", () => {
    const duplicate = [parcel("x"), parcel("x")];
    expect(assessCustoms(duplicate)).toEqual({ ok: false, code: "DUPLICATE_ID" });
    expect(assessCustoms([...duplicate, parcel(" bad")])).toEqual({ ok: false, code: "INVALID_INPUT" });
    for (const bad of [null, {}, parcel("x", { valueCents: NaN }), parcel("x", { weightGrams: 0 }),
      parcel("x", { zone: "other" as CustomsParcel["zone"] })]) {
      expect(assessCustoms([bad] as CustomsParcel[])).toEqual({ ok: false, code: "INVALID_INPUT" });
    }
    expect(assessCustoms(new Array(1))).toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(assessCustoms(null as unknown as CustomsParcel[])).toEqual({ ok: false, code: "INVALID_INPUT" });
  });

  it("accepts the inclusive total limit and rejects greater sums", () => {
    const parcels = Array.from({ length: 125 }, (_, i) =>
      parcel(String(i), { category: "food", valueCents: 1_000_000 }));
    expect(assessCustoms(parcels)).toMatchObject({ ok: true, value: { totalDutyCents: 10_000_000 } });
    expect(assessCustoms([...parcels, parcel("extra", { category: "food", valueCents: 1 })]))
      .toEqual({ ok: false, code: "LIMIT_EXCEEDED" });
    expect(assessCustoms([...parcels, parcel("0"), parcel("invalid", { weightGrams: -1 })]))
      .toEqual({ ok: false, code: "INVALID_INPUT" });
  });

  it("rejects arrays masquerading as parcels without masking unexpected errors", () => {
    const arrayParcel = Object.assign([], parcel("x"));
    expect(assessCustoms([parcel("a"), parcel("a"), arrayParcel]))
      .toEqual({ ok: false, code: "INVALID_INPUT" });
    const broken = { ...parcel("x"), get valueCents(): number { throw new Error("broken"); } };
    expect(() => assessCustoms([broken])).toThrow("broken");
  });
});
