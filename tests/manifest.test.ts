import { describe, expect, it, vi } from "vitest";
import { buildManifest, formatManifest } from "../src/index.js";
import type { Gift, Rule } from "../src/index.js";

const gift = (id: string, weightKg: number, destination = "FR"): Gift => ({
  id, name: id, weightKg, destination,
});

describe("buildManifest", () => {
  it("packs and prints the complete reference example", () => {
    const manifest = buildManifest([
      gift("a", 6), gift("b", 5), gift("c", 4),
      { ...gift("d", 1), fragile: true }, gift("e", 12, "DE"),
    ]);
    expect(manifest.parcels.map(({ id, giftIds, weightKg, fragile, oversize }) =>
      ({ id, giftIds, weightKg, fragile, oversize }),
    )).toEqual([
      { id: "HOME-1", giftIds: ["a", "c"], weightKg: 10, fragile: false, oversize: false },
      { id: "HOME-2", giftIds: ["b"], weightKg: 5, fragile: false, oversize: false },
      { id: "HOME-3", giftIds: ["d"], weightKg: 1, fragile: true, oversize: false },
      { id: "EU-1", giftIds: ["e"], weightKg: 12, fragile: false, oversize: true },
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

  it("uses duplicate, weight, then first validation error priority in input order", () => {
    const first: Rule = vi.fn((g) => g.id === "rule"
      ? { code: "FIRST", giftId: g.id, message: "" } : null);
    const second: Rule = (g) => g.id === "rule"
      ? { code: "SECOND", giftId: g.id, message: "" } : null;
    const manifest = buildManifest([
      gift("invalid", 0), gift("invalid", 2),
      gift("rule", 1), gift("rule", NaN),
      gift("ok", 1), gift("ok", -1),
      gift("nan", NaN), gift("infinity", Infinity), gift("negative", -1),
    ], [first, second]);
    expect(manifest.rejected).toEqual([
      { giftId: "invalid", code: "INVALID_WEIGHT" },
      { giftId: "invalid", code: "DUPLICATE_ID" },
      { giftId: "rule", code: "FIRST" },
      { giftId: "rule", code: "DUPLICATE_ID" },
      { giftId: "ok", code: "DUPLICATE_ID" },
      { giftId: "nan", code: "INVALID_WEIGHT" },
      { giftId: "infinity", code: "INVALID_WEIGHT" },
      { giftId: "negative", code: "INVALID_WEIGHT" },
    ]);
    expect(first).toHaveBeenCalledTimes(2);
    expect(manifest.parcels.flatMap((p) => p.giftIds)).toEqual(["ok"]);
    expect(formatManifest(manifest)).toContain(
      "Refusés: invalid (INVALID_WEIGHT), invalid (DUPLICATE_ID), rule (FIRST), rule (DUPLICATE_ID), ok (DUPLICATE_ID), nan (INVALID_WEIGHT), infinity (INVALID_WEIGHT), negative (INVALID_WEIGHT)",
    );
  });

  it("formats empty manifests and both flags without a discount line", () => {
    expect(formatManifest(buildManifest([]))).toBe("Sous-total: 0.00 €\nTotal: 0.00 €");
    const manifest = buildManifest([{ ...gift("fragile", 11), fragile: true }]);
    expect(formatManifest(manifest)).toBe([
      "Colis HOME-1 [fragile] [hors gabarit] (1 cadeau, 11.000 kg): 25.50 €",
      "Sous-total: 25.50 €",
      "Total: 25.50 €",
    ].join("\n"));
  });

  it("prints the 10 percent volume discount", () => {
    const manifest = buildManifest(Array.from({ length: 8 }, (_, i) => gift(`${i}`, 10)));
    expect(formatManifest(manifest).split("\n").slice(-3)).toEqual([
      "Sous-total: 64.00 €",
      "Remise volume (10 %): -6.40 €",
      "Total: 57.60 €",
    ]);
  });
});
