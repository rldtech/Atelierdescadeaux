import { describe, expect, it } from "vitest";
import type { Gift } from "../src/gift.js";
import { packParcels, PARCEL_MAX_KG } from "../src/packing.js";

function gift(id: string, weightKg: number, destination = "FR", fragile?: boolean): Gift {
  return { id, name: id, weightKg, destination, fragile };
}

describe("packParcels", () => {
  it("returns no parcels for an empty list", () => {
    expect(packParcels([])).toEqual([]);
  });

  it("rejects zero, negative and non-finite weights", () => {
    for (const weight of [0, -0, -1, NaN, Infinity, -Infinity]) {
      expect(() => packParcels([gift("ok", 1), gift("bad", weight)])).toThrow(RangeError);
    }
  });

  it("packs the example, separating fragile gifts and oversize gifts", () => {
    expect(packParcels([
      gift("a", 6), gift("b", 5), gift("c", 4),
      gift("d", 1, "FR", true), gift("e", 12, "DE"),
    ])).toEqual([
      { id: "HOME-1", zone: "HOME", giftIds: ["a", "c"], weightKg: 10, fragile: false, oversize: false },
      { id: "HOME-2", zone: "HOME", giftIds: ["b"], weightKg: 5, fragile: false, oversize: false },
      { id: "HOME-3", zone: "HOME", giftIds: ["d"], weightKg: 1, fragile: true, oversize: false },
      { id: "EU-1", zone: "EU", giftIds: ["e"], weightKg: 12, fragile: false, oversize: true },
    ]);
  });

  it("uses the first fitting parcel rather than the most filled one", () => {
    const parcels = packParcels([
      gift("d", 1), gift("c", 3), gift("b", 6), gift("a", 8),
    ]);
    expect(parcels.map((parcel) => [parcel.giftIds, parcel.weightKg])).toEqual([
      [["a", "d"], 9],
      [["b", "c"], 9],
    ]);
  });

  it("sorts by weight and rounds each gift to grams for fitting and summing", () => {
    const parcels = packParcels([
      gift("z", 5.00049), gift("a", 5.0004), gift("tiny", 0.0001),
      gift("other", 0.0006),
    ]);
    expect(parcels.map((parcel) => [parcel.giftIds, parcel.weightKg])).toEqual([
      [["z", "a", "tiny"], 10],
      [["other"], 0.001],
    ]);
  });

  it("orders equal weights by JavaScript string comparison without changing the input", () => {
    const gifts = [gift("a", 4), gift("Z", 4), gift("A", 4)];
    const before = structuredClone(gifts);
    expect(packParcels(gifts).map((parcel) => parcel.giftIds)).toEqual([
      ["A", "Z"], ["a"],
    ]);
    expect(gifts).toEqual(before);
  });

  it("orders and numbers zones, normalizes destinations, and groups by zone", () => {
    expect(packParcels([
      gift("world", 1, "JP"), gift("us", 1, "US"),
      gift("be", 1, " be "), gift("fr", 1, " fr "),
      gift("de", 1, "DE"), gift("ca", 1, "CA"),
    ]).map(({ id, zone, giftIds }) => ({ id, zone, giftIds }))).toEqual([
      { id: "HOME-1", zone: "HOME", giftIds: ["fr"] },
      { id: "EU-1", zone: "EU", giftIds: ["be", "de"] },
      { id: "NA-1", zone: "NA", giftIds: ["ca", "us"] },
      { id: "WORLD-1", zone: "WORLD", giftIds: ["world"] },
    ]);
  });

  it("orders ordinary, fragile, then oversize parcels across both fragility groups", () => {
    expect(packParcels([
      gift("over-small", 10.0001, "FR", true),
      gift("z-over", 12, "FR", false),
      gift("a-over", 12, "FR", true),
      gift("fragile", 1, "FR", true),
      gift("normal", PARCEL_MAX_KG),
      gift("false", 1, "FR", false),
    ])).toEqual([
      { id: "HOME-1", zone: "HOME", giftIds: ["normal"], weightKg: 10, fragile: false, oversize: false },
      { id: "HOME-2", zone: "HOME", giftIds: ["false"], weightKg: 1, fragile: false, oversize: false },
      { id: "HOME-3", zone: "HOME", giftIds: ["fragile"], weightKg: 1, fragile: true, oversize: false },
      { id: "HOME-4", zone: "HOME", giftIds: ["a-over"], weightKg: 12, fragile: true, oversize: true },
      { id: "HOME-5", zone: "HOME", giftIds: ["z-over"], weightKg: 12, fragile: false, oversize: true },
      { id: "HOME-6", zone: "HOME", giftIds: ["over-small"], weightKg: 10, fragile: true, oversize: true },
    ]);
  });
});
