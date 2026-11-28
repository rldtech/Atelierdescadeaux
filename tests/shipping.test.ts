import { describe, expect, it } from "vitest";
import { basketShippingCost, shippingCost } from "../src/shipping.js";
import { zoneOf } from "../src/zones.js";

const gift = (destination: string, weightKg: number) => ({ id: "g", name: "Toy", destination, weightKg });

describe("zoneOf", () => {
  it("normalizes the country code", () => {
    expect(zoneOf(" fr ")).toBe("HOME");
  });

  it("falls back to WORLD for unknown countries", () => {
    expect(zoneOf("JP")).toBe("WORLD");
  });
});

describe("shippingCost", () => {
  it("applies base fee plus weight rate", () => {
    expect(shippingCost(gift("FR", 1))).toBe(3.5);
    expect(shippingCost(gift("DE", 2))).toBe(8);
    expect(shippingCost(gift("US", 1.5))).toBe(15);
  });

  it("rounds to the cent", () => {
    expect(shippingCost(gift("FR", 0.333))).toBe(3.17);
  });

  it.each([0, -1, NaN, Infinity, -Infinity])("rejects invalid weight %s", (weight) => {
    expect(() => shippingCost(gift("FR", weight))).toThrow(RangeError);
    expect(() => basketShippingCost([gift("DE", 1), gift("FR", weight)])).toThrow(RangeError);
  });
});

describe("basketShippingCost", () => {
  it("charges one base fee for gifts in the same zone", () => {
    expect(basketShippingCost([gift("FR", 1), gift("FR", 2)])).toEqual({
      byZone: { HOME: 4.5 }, subtotal: 4.5, discount: 0, total: 4.5,
    });
  });

  it("charges each zone and discounts baskets of three gifts", () => {
    expect(basketShippingCost([gift("FR", 1), gift("DE", 2), gift("US", 1.5)])).toEqual({
      byZone: { HOME: 3.5, EU: 8, NA: 15 }, subtotal: 26.5, discount: 2.65, total: 23.85,
    });
  });

  it("rounds each zone before calculating the discount", () => {
    expect(basketShippingCost([gift("FR", 0.333), gift("DE", 0.333), gift("JP", 0.333)])).toEqual({
      byZone: { HOME: 3.17, EU: 6.33, WORLD: 19 }, subtotal: 28.5, discount: 2.85, total: 25.65,
    });
  });

  it("returns an empty basket", () => {
    expect(basketShippingCost([])).toEqual({ byZone: {}, subtotal: 0, discount: 0, total: 0 });
  });
});
