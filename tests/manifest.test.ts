import { describe, expect, it } from "vitest";
import {
  buildManifest,
  formatManifest,
  packParcels,
  priceParcels,
  type Gift,
  type Parcel,
  type Rule,
} from "../src/index.js";

function gift(id: string, weightKg: number, destination = "FR", fragile = false): Gift {
  return { id, name: id, weightKg, destination, fragile };
}

describe("packParcels", () => {
  it("uses decreasing weight, id ties, and the first fitting parcel", () => {
    const parcels = packParcels([
      gift("e", 2), gift("b", 5), gift("d", 2), gift("c", 3), gift("a", 6),
    ]);
    expect(parcels.map(({ id, giftIds, weightKg }) => ({ id, giftIds, weightKg }))).toEqual([
      { id: "HOME-1", giftIds: ["a", "c"], weightKg: 9 },
      { id: "HOME-2", giftIds: ["b", "d", "e"], weightKg: 9 },
    ]);
  });

  it("orders zones, ordinary and fragile parcels, and oversized parcels", () => {
    const parcels = packParcels([
      gift("world", 1, "JP"), gift("na", 1, "US"),
      gift("big-z", 12, "FR", true), gift("small-fragile", 1, "FR", true),
      gift("big-a", 12), gift("big-small", 10.0001), gift("normal", 1),
      gift("eu", 1, " de "),
    ]);
    expect(parcels.map(({ id, giftIds, fragile, oversize }) => ({ id, giftIds, fragile, oversize }))).toEqual([
      { id: "HOME-1", giftIds: ["normal"], fragile: false, oversize: false },
      { id: "HOME-2", giftIds: ["small-fragile"], fragile: true, oversize: false },
      { id: "HOME-3", giftIds: ["big-a"], fragile: false, oversize: true },
      { id: "HOME-4", giftIds: ["big-z"], fragile: true, oversize: true },
      { id: "HOME-5", giftIds: ["big-small"], fragile: false, oversize: true },
      { id: "EU-1", giftIds: ["eu"], fragile: false, oversize: false },
      { id: "NA-1", giftIds: ["na"], fragile: false, oversize: false },
      { id: "WORLD-1", giftIds: ["world"], fragile: false, oversize: false },
    ]);
  });

  it("rounds each weight to grams before summing and testing capacity", () => {
    const parcels = packParcels([gift("a", 5.00049), gift("b", 4.99949), gift("c", 0.0006)]);
    expect(parcels.map(({ giftIds, weightKg }) => ({ giftIds, weightKg }))).toEqual([
      { giftIds: ["a", "b", "c"], weightKg: 10 },
    ]);
    expect(packParcels([gift("a", 5.0006), gift("b", 4.9996)]).map((p) => p.weightKg)).toEqual([5.001, 5]);
  });

  it("rejects nonpositive and nonfinite weights and accepts an empty list", () => {
    for (const weight of [0, -1, NaN, Infinity, -Infinity]) {
      expect(() => packParcels([gift("bad", weight)])).toThrow(RangeError);
    }
    expect(packParcels([])).toEqual([]);
  });
});

describe("priceParcels", () => {
  const parcel = (id: string, overrides: Partial<Parcel> = {}): Parcel => ({
    id, zone: "HOME", giftIds: [id], weightKg: 1, fragile: false, oversize: false, ...overrides,
  });

  it("rounds line costs before summing and applies both surcharges", () => {
    expect(priceParcels([
      parcel("one", { weightKg: 1.011 }),
      parcel("two", { zone: "EU", weightKg: 12, fragile: true, oversize: true }),
    ])).toEqual({
      lines: [{ parcelId: "one", cost: 3.51 }, { parcelId: "two", cost: 35 }],
      subtotal: 38.51, discountRate: 0, discount: 0, total: 38.51,
    });
  });

  it("applies volume thresholds and caps the discount", () => {
    for (const [count, rate] of [[0, 0], [3, 0], [4, 0.05], [7, 0.05], [8, 0.1]] as const) {
      const pricing = priceParcels(Array.from({ length: count }, (_, i) => parcel(`${i}`)));
      expect(pricing.discountRate).toBe(rate);
      expect(pricing.discount).toBe(Math.round(pricing.subtotal * rate * 100) / 100);
      expect(pricing.total).toBe(Math.round((pricing.subtotal - pricing.discount) * 100) / 100);
    }
    const pricing = priceParcels(Array.from({ length: 8 }, (_, i) => parcel(`${i}`, { zone: "WORLD", weightKg: 100 })));
    expect(pricing.discount).toBe(20);
    expect(pricing.total).toBe(pricing.subtotal - 20);
    expect(priceParcels([])).toEqual({ lines: [], subtotal: 0, discountRate: 0, discount: 0, total: 0 });
  });
});

describe("manifest", () => {
  it("reproduces the specified example exactly", () => {
    const manifest = buildManifest([
      gift("a", 6), gift("b", 5), gift("c", 4), gift("d", 1, "FR", true), gift("e", 12, "DE"),
    ]);
    expect(manifest.parcels.map((p) => p.giftIds)).toEqual([["a", "c"], ["b"], ["d"], ["e"]]);
    expect(formatManifest(manifest)).toBe([
      "Colis HOME-1 (2 cadeaux, 10.000 kg): 8.00 €",
      "Colis HOME-2 (1 cadeau, 5.000 kg): 5.50 €",
      "Colis HOME-3 [fragile] (1 cadeau, 1.000 kg): 5.50 €",
      "Colis EU-1 [hors gabarit] (1 cadeau, 12.000 kg): 33.00 €",
      "Sous-total: 52.00 €",
      "Remise volume (5 %): -2.60 €",
      "Total: 49.40 €",
    ].join("\n"));
  });

  it("prioritizes duplicates, invalid weights, and then the first rule error", () => {
    const calls: string[] = [];
    const rules: Rule[] = [
      (g) => { calls.push(g.id); return { giftId: g.id, code: "FIRST", message: "" }; },
      (g) => ({ giftId: g.id, code: "SECOND", message: "" }),
    ];
    const manifest = buildManifest([
      gift("invalid", 0), gift("invalid", NaN), gift("rule", 1),
      gift("rule", 0), gift("other", Infinity),
    ], rules);
    expect(manifest.rejected).toEqual([
      { giftId: "invalid", code: "INVALID_WEIGHT" },
      { giftId: "invalid", code: "DUPLICATE_ID" },
      { giftId: "rule", code: "FIRST" },
      { giftId: "rule", code: "DUPLICATE_ID" },
      { giftId: "other", code: "INVALID_WEIGHT" },
    ]);
    expect(calls).toEqual(["rule"]);
    expect(formatManifest(manifest)).toBe([
      "Sous-total: 0.00 €", "Total: 0.00 €",
      "Refusés: invalid (INVALID_WEIGHT), invalid (DUPLICATE_ID), rule (FIRST), rule (DUPLICATE_ID), other (INVALID_WEIGHT)",
    ].join("\n"));
  });

  it("prints both flags for an oversized fragile parcel and omits zero discount", () => {
    expect(formatManifest(buildManifest([gift("a", 11, "FR", true)]))).toBe([
      "Colis HOME-1 [fragile] [hors gabarit] (1 cadeau, 11.000 kg): 25.50 €",
      "Sous-total: 25.50 €",
      "Total: 25.50 €",
    ].join("\n"));
    expect(formatManifest(buildManifest([]))).toBe("Sous-total: 0.00 €\nTotal: 0.00 €");
  });
});
