import { describe, expect, it } from "vitest";
import { formatQuote, quote } from "../src/index.js";

const gifts = [
  { id: "g1", name: "Train", destination: "FR", weightKg: 1 },
  { id: "g2", name: "Puzzle", destination: "DE", weightKg: 2 },
  { id: "g3", name: "Doll", destination: "US", weightKg: 1.5 },
] as const;

describe("quote", () => {
  it("groups gifts in the same zone and charges its base only once", () => {
    const q = quote([gifts[0], { ...gifts[1], destination: "FR" }]);
    expect(q).toEqual({
      giftCount: 2,
      byZone: { HOME: 4.5 },
      subtotal: 4.5,
      discount: 0,
      total: 4.5,
    });
  });

  it("applies the basket discount across zones", () => {
    expect(quote([...gifts])).toEqual({
      giftCount: 3,
      byZone: { HOME: 3.5, EU: 8, NA: 15 },
      subtotal: 26.5,
      discount: 2.65,
      total: 23.85,
    });
  });

  it("returns an empty quote for an empty sleigh", () => {
    expect(quote([])).toEqual({
      giftCount: 0,
      byZone: {},
      subtotal: 0,
      discount: 0,
      total: 0,
    });
  });

  it.each([0, -1, NaN, Infinity])("rejects invalid weight %s", (weightKg) => {
    expect(() => quote([{ ...gifts[0], weightKg }])).toThrow(RangeError);
  });
});

describe("formatQuote", () => {
  it("prints zone totals, discount and total", () => {
    expect(formatQuote(quote([...gifts]))).toBe(
      ["HOME: 3.50 €", "EU: 8.00 €", "NA: 15.00 €", "Remise panier: -2.65 €", "Total: 23.85 €"].join("\n"),
    );
  });

  it("orders all present zones regardless of gift order", () => {
    const world = { id: "g4", name: "Kite", destination: "JP", weightKg: 1 };
    expect(formatQuote(quote([world, gifts[2], gifts[1], gifts[0]]))).toBe(
      ["HOME: 3.50 €", "EU: 8.00 €", "NA: 15.00 €", "WORLD: 21.00 €", "Remise panier: -4.75 €", "Total: 42.75 €"].join("\n"),
    );
  });

  it("omits a zero discount and prints an empty quote", () => {
    expect(formatQuote(quote([gifts[0]]))).toBe("HOME: 3.50 €\nTotal: 3.50 €");
    expect(formatQuote(quote([]))).toBe("Total: 0.00 €");
  });

  it("prints a present zone even when its amount is zero", () => {
    expect(formatQuote({ giftCount: 1, byZone: { EU: 0 }, subtotal: 0, discount: 0, total: 0 }))
      .toBe("EU: 0.00 €\nTotal: 0.00 €");
  });
});
