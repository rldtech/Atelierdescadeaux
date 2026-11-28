import { describe, expect, it } from "vitest";
import { quote } from "../src/checkout.js";
import { formatQuote } from "../src/receipt.js";

const gifts = [
  { id: "g1", name: "Train", destination: "FR", weightKg: 1 },
  { id: "g2", name: "Puzzle", destination: "DE", weightKg: 2 },
];

describe("quote", () => {
  it("returns the basket cost and gift count", () => {
    expect(quote(gifts)).toEqual({
      giftCount: 2, byZone: { HOME: 3.5, EU: 8 }, subtotal: 11.5, discount: 0, total: 11.5,
    });
  });

  it("returns zero for an empty sleigh", () => {
    expect(quote([])).toEqual({ giftCount: 0, byZone: {}, subtotal: 0, discount: 0, total: 0 });
  });
});

describe("formatQuote", () => {
  it("prints one line per zone and the total", () => {
    expect(formatQuote(quote(gifts))).toBe(
      ["HOME: 3.50 €", "EU: 8.00 €", "Total: 11.50 €"].join("\n"),
    );
  });

  it("prints zones in order and includes the basket discount", () => {
    const usGift = { id: "g3", name: "Doll", destination: "US", weightKg: 1.5 };
    expect(quote([usGift, ...gifts])).toEqual({
      giftCount: 3, byZone: { HOME: 3.5, EU: 8, NA: 15 }, subtotal: 26.5, discount: 2.65, total: 23.85,
    });
    expect(formatQuote(quote([usGift, ...gifts]))).toBe(
      ["HOME: 3.50 €", "EU: 8.00 €", "NA: 15.00 €", "Remise panier: -2.65 €", "Total: 23.85 €"].join("\n"),
    );
  });

  it("prints only the total for an empty basket", () => {
    expect(formatQuote(quote([]))).toBe("Total: 0.00 €");
  });

  it("prints WORLD last regardless of input order", () => {
    const worldGift = { id: "g4", name: "Book", destination: "JP", weightKg: 1 };
    expect(formatQuote(quote([worldGift, gifts[0]!]))).toBe(
      ["HOME: 3.50 €", "WORLD: 21.00 €", "Total: 24.50 €"].join("\n"),
    );
  });
});
