import { describe, expect, it } from "vitest";
import { quote } from "../src/checkout.js";
import { formatQuote } from "../src/receipt.js";

const gifts = [
  { id: "g1", name: "Train", destination: "FR", weightKg: 1 },
  { id: "g2", name: "Puzzle", destination: "DE", weightKg: 2 },
];

describe("quote", () => {
  it("sums the shipping cost of every gift", () => {
    const q = quote(gifts);
    expect(q.lines.map((l) => l.cost)).toEqual([3.5, 8]);
    expect(q.total).toBe(11.5);
  });

  it("returns zero for an empty sleigh", () => {
    expect(quote([]).total).toBe(0);
  });
});

describe("formatQuote", () => {
  it("prints one line per gift and the total", () => {
    expect(formatQuote(quote(gifts))).toBe(
      ["- Train (g1): 3.50 €", "- Puzzle (g2): 8.00 €", "Total: 11.50 €"].join("\n"),
    );
  });
});
