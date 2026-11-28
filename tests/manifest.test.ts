import { describe, expect, it, vi } from "vitest";
import type { Gift } from "../src/gift.js";
import { buildManifest, formatManifest } from "../src/manifest.js";
import { priceParcels as priceParcelsReference } from "../src/pricing.js";
import { RULES, type Rule } from "../src/rules/index.js";
import * as exports from "../src/index.js";

const gift = (id: string, weightKg: number, destination = "FR", fragile = false): Gift => ({
  id, name: id, weightKg, destination, fragile,
});

describe("buildManifest", () => {
  it("builds and prints the exact specified example", () => {
    const manifest = buildManifest([
      gift("a", 6), gift("b", 5), gift("c", 4), gift("d", 1, "FR", true), gift("e", 12, "DE"),
    ]);
    expect(manifest.parcels.map(({ id, giftIds, weightKg, fragile, oversize }) =>
      ({ id, giftIds, weightKg, fragile, oversize }))).toEqual([
      { id: "HOME-1", giftIds: ["a", "c"], weightKg: 10, fragile: false, oversize: false },
      { id: "HOME-2", giftIds: ["b"], weightKg: 5, fragile: false, oversize: false },
      { id: "HOME-3", giftIds: ["d"], weightKg: 1, fragile: true, oversize: false },
      { id: "EU-1", giftIds: ["e"], weightKg: 12, fragile: false, oversize: true },
    ]);
    expect(manifest.rejected).toEqual([]);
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

  it("rejects in input order with duplicate, weight, then first rule priority", () => {
    const first = vi.fn<Rule>((g) => ({ code: "FIRST", giftId: g.id, message: "" }));
    const second: Rule = (g) => ({ code: "SECOND", giftId: g.id, message: "" });
    const manifest = buildManifest([
      gift("invalid", 0), gift("invalid", NaN),
      gift("rule", 1), gift("rule", -1),
      gift("nan", NaN), gift("infinity", Infinity), gift("negative-infinity", -Infinity),
      gift("negative", -1),
    ], [first, second]);
    expect(manifest.rejected).toEqual([
      { giftId: "invalid", code: "INVALID_WEIGHT" },
      { giftId: "invalid", code: "DUPLICATE_ID" },
      { giftId: "rule", code: "FIRST" },
      { giftId: "rule", code: "DUPLICATE_ID" },
      { giftId: "nan", code: "INVALID_WEIGHT" },
      { giftId: "infinity", code: "INVALID_WEIGHT" },
      { giftId: "negative-infinity", code: "INVALID_WEIGHT" },
      { giftId: "negative", code: "INVALID_WEIGHT" },
    ]);
    expect(first).toHaveBeenCalledTimes(1);
    expect(manifest.parcels).toEqual([]);
  });

  it("uses the default rules and accepts only valid gifts", () => {
    const rule: Rule = (g) => g.id === "bad" ? { code: "BAD", giftId: g.id, message: "" } : null;
    RULES.push(rule);
    try {
      const manifest = buildManifest([gift("good", 1), gift("bad", 1), gift("good", 1)]);
      expect(manifest.parcels[0]?.giftIds).toEqual(["good"]);
      expect(manifest.rejected).toEqual([
        { giftId: "bad", code: "BAD" },
        { giftId: "good", code: "DUPLICATE_ID" },
      ]);
    } finally {
      RULES.pop();
    }
  });

  it("prints both flags, rejected gifts and no zero discount", () => {
    const manifest = buildManifest([
      gift("large", 11, "FR", true), gift("bad", 0), gift("bad", 1),
    ]);
    expect(formatManifest(manifest)).toBe([
      "Colis HOME-1 [fragile] [hors gabarit] (1 cadeau, 11.000 kg): 25.50 €",
      "Sous-total: 25.50 €",
      "Total: 25.50 €",
      "Refusés: bad (INVALID_WEIGHT), bad (DUPLICATE_ID)",
    ].join("\n"));
  });

  it("prints the 10 percent volume discount", () => {
    const manifest = buildManifest(Array.from({ length: 8 }, (_, i) => gift(`${i}`, 11)));
    expect(formatManifest(manifest).split("\n").slice(-3)).toEqual([
      "Sous-total: 188.00 €",
      "Remise volume (10 %): -18.80 €",
      "Total: 169.20 €",
    ]);
  });

  it("prints an empty manifest and exposes the public API", () => {
    expect(formatManifest(buildManifest([]))).toBe("Sous-total: 0.00 €\nTotal: 0.00 €");
    expect(exports.packParcels).toBeTypeOf("function");
    expect(exports.priceParcels).toBe(priceParcelsReference);
    expect(exports.buildManifest).toBe(buildManifest);
    expect(exports.formatManifest).toBe(formatManifest);
  });
});
