import { describe, expect, it } from "vitest";
import type { Gift } from "../src/gift.js";
import { packParcels } from "../src/packing.js";

const gift = (id: string, weightKg: number, destination = "FR", fragile = false): Gift => ({
  id, name: id, weightKg, destination, fragile,
});

describe("packParcels", () => {
  it("returns no parcels for an empty list and rejects every invalid weight", () => {
    expect(packParcels([])).toEqual([]);
    for (const weight of [0, -1, NaN, Infinity, -Infinity]) {
      expect(() => packParcels([gift("ok", 1), gift("invalid", weight)])).toThrow(RangeError);
    }
  });

  it("matches the example and numbers parcels separately by zone", () => {
    expect(packParcels([
      gift("a", 6), gift("b", 5), gift("c", 4), gift("d", 1, "FR", true), gift("e", 12, "DE"),
    ])).toEqual([
      { id: "HOME-1", zone: "HOME", giftIds: ["a", "c"], weightKg: 10, fragile: false, oversize: false },
      { id: "HOME-2", zone: "HOME", giftIds: ["b"], weightKg: 5, fragile: false, oversize: false },
      { id: "HOME-3", zone: "HOME", giftIds: ["d"], weightKg: 1, fragile: true, oversize: false },
      { id: "EU-1", zone: "EU", giftIds: ["e"], weightKg: 12, fragile: false, oversize: true },
    ]);
  });

  it("uses first-fit in opening order rather than the best-fitting parcel", () => {
    const parcels = packParcels([gift("d", 2), gift("c", 3), gift("b", 5), gift("a", 6)]);
    expect(parcels.map((parcel) => parcel.giftIds)).toEqual([["a", "c"], ["b", "d"]]);
    expect(parcels.map((parcel) => parcel.weightKg)).toEqual([9, 7]);
  });

  it("sorts by actual weight descending and JavaScript string order for ties", () => {
    const parcels = packParcels([
      gift("a", 2), gift("é", 2), gift("Z", 2), gift("slightly-heavier", 2.0001),
    ]);
    expect(parcels[0]?.giftIds).toEqual(["slightly-heavier", "Z", "a", "é"]);
  });

  it("rounds each weight to grams before checking capacity and summing", () => {
    const parcels = packParcels([
      gift("a", 5.00049), gift("b", 4.99949), gift("c", 0.00049),
    ]);
    expect(parcels).toEqual([
      { id: "HOME-1", zone: "HOME", giftIds: ["a", "b", "c"], weightKg: 9.999, fragile: false, oversize: false },
    ]);
    expect(packParcels([gift("a", 5.0006), gift("b", 4.9996)]).map((p) => p.weightKg))
      .toEqual([5.001, 5]);
  });

  it("orders zones, groups and oversize parcels independently of input order", () => {
    const parcels = packParcels([
      gift("world", 1, "JP"), gift("na", 1, "US"),
      gift("small-fragile", 1, "FR", true), gift("normal", 1, " fr "),
      gift("large-b", 12, "FR", true), gift("large-a", 12, "FR"),
      gift("largest", 15, "FR", true), gift("just-over", 10.0001, "FR"),
      gift("eu", 1, "DE"),
    ]);
    expect(parcels.map((p) => [p.id, p.giftIds, p.fragile, p.oversize])).toEqual([
      ["HOME-1", ["normal"], false, false],
      ["HOME-2", ["small-fragile"], true, false],
      ["HOME-3", ["largest"], true, true],
      ["HOME-4", ["large-a"], false, true],
      ["HOME-5", ["large-b"], true, true],
      ["HOME-6", ["just-over"], false, true],
      ["EU-1", ["eu"], false, false],
      ["NA-1", ["na"], false, false],
      ["WORLD-1", ["world"], false, false],
    ]);
    expect(parcels[5]?.weightKg).toBe(10);
  });
});
