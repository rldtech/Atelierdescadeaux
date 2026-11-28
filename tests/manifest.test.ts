import { describe, expect, it, vi } from "vitest";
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
  it("uses first-fit decreasing, breaks ties by id, and does not mutate the input", () => {
    const gifts = [gift("e", 2), gift("b", 5), gift("d", 3), gift("c", 4), gift("a", 6)];
    expect(packParcels(gifts)).toEqual([
      { id: "HOME-1", zone: "HOME", giftIds: ["a", "c"], weightKg: 10, fragile: false, oversize: false },
      { id: "HOME-2", zone: "HOME", giftIds: ["b", "d", "e"], weightKg: 10, fragile: false, oversize: false },
    ]);
    expect(gifts.map((item) => item.id)).toEqual(["e", "b", "d", "c", "a"]);
    expect(packParcels([gift("z", 5), gift("A", 5), gift("a", 5)])[0]?.giftIds).toEqual(["A", "a"]);
    expect(packParcels([gift("a", 6), gift("b", 5), gift("c", 2), gift("d", 2)])
      .map((parcel) => parcel.giftIds)).toEqual([["a", "c", "d"], ["b"]]);
  });

  it("groups zones and fragile gifts, then orders oversize parcels by weight and id", () => {
    const gifts = [
      gift("world", 1, "JP"), gift("us", 1, "US"), gift("eu", 1, "DE"),
      gift("over-z", 12, "FR", true), gift("over-a", 12), gift("over-heavy", 13),
      gift("fragile", 1, "FR", true), gift("ordinary", 1),
    ];
    expect(packParcels(gifts).map(({ id, giftIds, fragile, oversize }) => ({ id, giftIds, fragile, oversize }))).toEqual([
      { id: "HOME-1", giftIds: ["ordinary"], fragile: false, oversize: false },
      { id: "HOME-2", giftIds: ["fragile"], fragile: true, oversize: false },
      { id: "HOME-3", giftIds: ["over-heavy"], fragile: false, oversize: true },
      { id: "HOME-4", giftIds: ["over-a"], fragile: false, oversize: true },
      { id: "HOME-5", giftIds: ["over-z"], fragile: true, oversize: true },
      { id: "EU-1", giftIds: ["eu"], fragile: false, oversize: false },
      { id: "NA-1", giftIds: ["us"], fragile: false, oversize: false },
      { id: "WORLD-1", giftIds: ["world"], fragile: false, oversize: false },
    ]);
  });

  it("uses individually rounded grams for capacity and parcel weight", () => {
    expect(packParcels([gift("a", 5.0004), gift("b", 4.9996)]).map((p) => p.weightKg)).toEqual([10]);
    expect(packParcels([gift("a", 5.0006), gift("b", 4.9996)]).map((p) => p.weightKg)).toEqual([5.001, 5]);
    expect(packParcels([gift("over", 10.0001)])[0]).toMatchObject({ weightKg: 10, oversize: true });
    expect(packParcels([gift("small", 0.0001)])[0]?.weightKg).toBe(0);
  });

  it("rejects all invalid weights and handles an empty input", () => {
    expect(packParcels([])).toEqual([]);
    for (const weight of [0, -1, NaN, Infinity, -Infinity]) {
      expect(() => packParcels([gift("invalid", weight)])).toThrow(RangeError);
    }
  });
});

describe("priceParcels", () => {
  const parcel = (id: string, overrides: Partial<Parcel> = {}): Parcel => ({
    id, zone: "HOME", giftIds: [id], weightKg: 1, fragile: false, oversize: false, ...overrides,
  });

  it("prices each zone, rounds each line, and adds both surcharges", () => {
    const pricing = priceParcels([
      parcel("h", { weightKg: 1.234 }),
      parcel("e", { zone: "EU", weightKg: 2 }),
      parcel("n", { zone: "NA", weightKg: 3 }),
      parcel("w", { zone: "WORLD", weightKg: 11, fragile: true, oversize: true }),
    ]);
    expect(pricing).toEqual({
      lines: [
        { parcelId: "h", cost: 3.62 }, { parcelId: "e", cost: 8 },
        { parcelId: "n", cost: 18 }, { parcelId: "w", cost: 68 },
      ],
      subtotal: 97.62, discountRate: 0.05, discount: 4.88, total: 92.74,
    });
  });

  it("applies the parcel-count thresholds, cent rounding and discount cap", () => {
    const parcels = Array.from({ length: 8 }, (_, i) => parcel(`${i}`));
    expect(priceParcels([])).toEqual({ lines: [], subtotal: 0, discountRate: 0, discount: 0, total: 0 });
    expect(priceParcels(parcels.slice(0, 3))).toMatchObject({ discountRate: 0, discount: 0 });
    expect(priceParcels(parcels.slice(0, 4))).toMatchObject({ subtotal: 14, discountRate: 0.05, discount: 0.7, total: 13.3 });
    expect(priceParcels(parcels.slice(0, 7)).discountRate).toBe(0.05);
    expect(priceParcels(parcels)).toMatchObject({ subtotal: 28, discountRate: 0.1, discount: 2.8, total: 25.2 });
    expect(priceParcels(parcels.map((p) => ({ ...p, zone: "WORLD", weightKg: 20 })))).toMatchObject({
      subtotal: 624, discountRate: 0.1, discount: 20, total: 604,
    });
  });
});

describe("manifest", () => {
  it("matches the example exactly", () => {
    const manifest = buildManifest([
      gift("a", 6), gift("b", 5), gift("c", 4), gift("d", 1, "FR", true), gift("e", 12, "DE"),
    ]);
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

  it("rejects in input order with duplicate, weight and rule precedence", () => {
    const first = vi.fn<Rule>((g) => ({ code: "FIRST", giftId: g.id, message: "" }));
    const second: Rule = (g) => ({ code: "SECOND", giftId: g.id, message: "" });
    const result = buildManifest([
      gift("bad", 0), gift("bad", NaN), gift("rule", 2), gift("rule", -1), gift("other", Infinity),
    ], [first, second]);
    expect(result.rejected).toEqual([
      { giftId: "bad", code: "INVALID_WEIGHT" }, { giftId: "bad", code: "DUPLICATE_ID" },
      { giftId: "rule", code: "FIRST" }, { giftId: "rule", code: "DUPLICATE_ID" },
      { giftId: "other", code: "INVALID_WEIGHT" },
    ]);
    expect(first).toHaveBeenCalledTimes(1);
    expect(result.parcels).toEqual([]);
    expect(formatManifest(result)).toBe([
      "Sous-total: 0.00 €", "Total: 0.00 €",
      "Refusés: bad (INVALID_WEIGHT), bad (DUPLICATE_ID), rule (FIRST), rule (DUPLICATE_ID), other (INVALID_WEIGHT)",
    ].join("\n"));
  });

  it("prints both flags, a 10% discount, and rejected gifts", () => {
    const gifts = Array.from({ length: 8 }, (_, i) => gift(`${i}`, 11, "FR", i === 0));
    gifts.push(gift("bad", 0));
    const result = formatManifest(buildManifest(gifts));
    expect(result).toContain("Colis HOME-1 [fragile] [hors gabarit] (1 cadeau, 11.000 kg): 25.50 €");
    expect(result).toContain("Remise volume (10 %): -19.00 €");
    expect(result.endsWith("Refusés: bad (INVALID_WEIGHT)")).toBe(true);
    expect(formatManifest(buildManifest([]))).toBe("Sous-total: 0.00 €\nTotal: 0.00 €");
  });

  it("accepts valid gifts and rejects later duplicate ids", () => {
    const result = buildManifest([gift("ok", 1), gift("ok", 1)], [() => null]);
    expect(result.parcels[0]?.giftIds).toEqual(["ok"]);
    expect(result.rejected).toEqual([{ giftId: "ok", code: "DUPLICATE_ID" }]);
  });
});
