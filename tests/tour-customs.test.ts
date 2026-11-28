import { describe, expect, it } from "vitest";
import { assessCustoms } from "../src/tour/customs";
import type { CustomsParcel } from "../src/tour/types";

const parcel = (id: string, changes: Partial<CustomsParcel> = {}): CustomsParcel => ({
  id, zone: "domestic", category: "gift", valueCents: 0, weightGrams: 1, ...changes,
});

describe("assessCustoms", () => {
  it("calculates duty per parcel and inspection independently of exemptions", () => {
    const input = Object.freeze([
      Object.freeze(parcel("gift", { zone: "international", valueCents: 5_000 })),
      Object.freeze(parcel("gift-high", { zone: "international", valueCents: 5_001 })),
      Object.freeze(parcel("food", { zone: "regional", category: "food", valueCents: 101, weightGrams: 10_001 })),
      Object.freeze(parcel("toy", { zone: "domestic", category: "toy", valueCents: 1 })),
      Object.freeze(parcel("edge", { zone: "international", category: "food", valueCents: 20_000, weightGrams: 10_000 })),
      Object.freeze(parcel("inspect", { zone: "international", valueCents: 20_001 })),
    ]);
    expect(assessCustoms(input as unknown as CustomsParcel[])).toEqual({
      ok: true, value: {
        lines: [
          { id: "gift", dutyCents: 0, inspection: false },
          { id: "gift-high", dutyCents: 601, inspection: false },
          { id: "food", dutyCents: 9, inspection: true },
          { id: "toy", dutyCents: 1, inspection: false },
          { id: "edge", dutyCents: 3_000, inspection: false },
          { id: "inspect", dutyCents: 2_401, inspection: true },
        ],
        totalDutyCents: 6_012,
      },
    });
    expect(assessCustoms([])).toEqual({ ok: true, value: { lines: [], totalDutyCents: 0 } });
  });

  it("rejects malformed values, including sparse arrays, before duplicate IDs", () => {
    const invalid: unknown[] = [
      null, {}, parcel(" x"), parcel("x", { zone: "DOMESTIC" as CustomsParcel["zone"] }),
      parcel("x", { category: "other" as CustomsParcel["category"] }),
      parcel("x", { valueCents: -1 }), parcel("x", { valueCents: 1_000_001 }),
      parcel("x", { valueCents: 0.1 }), parcel("x", { weightGrams: 0 }),
      parcel("x", { weightGrams: Number.MAX_SAFE_INTEGER + 1 }),
    ];
    for (const bad of invalid) {
      expect(assessCustoms([parcel("a"), parcel("a"), bad] as CustomsParcel[]))
        .toEqual({ ok: false, code: "INVALID_INPUT" });
    }
    expect(assessCustoms(null as unknown as CustomsParcel[])).toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(assessCustoms(new Array(1))).toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(assessCustoms([parcel("a"), parcel("a")])).toEqual({ ok: false, code: "DUPLICATE_ID" });
  });

  it("accepts the exact total limit and checks duplicate IDs before overflow", () => {
    const entries = Array.from({ length: 1_000 }, (_, i) =>
      parcel(String(i), { category: "toy", valueCents: 1_000_000 }),
    );
    expect(assessCustoms(entries)).toMatchObject({ ok: true, value: { totalDutyCents: 10_000_000 } });
    expect(assessCustoms([...entries, parcel("extra", { category: "toy", valueCents: 1 })]))
      .toEqual({ ok: false, code: "LIMIT_EXCEEDED" });
    expect(assessCustoms([...entries, entries[0]!])).toEqual({ ok: false, code: "DUPLICATE_ID" });
  });
});
