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

  it("rejects non-positive weights", () => {
    expect(() => shippingCost(gift("FR", 0))).toThrow(RangeError);
  });
});

describe("basketShippingCost", () => {
  it("charges one base for gifts in the same zone", () => {
    expect(basketShippingCost([gift("FR", 1), gift("FR", 2)])).toEqual({
      byZone: { HOME: 4.5 },
      subtotal: 4.5,
      discount: 0,
      total: 4.5,
    });
    expect(basketShippingCost([gift("DE", 0.004), gift("BE", 0.004)])).toEqual({
      byZone: { EU: 6.01 },
      subtotal: 6.01,
      discount: 0,
      total: 6.01,
    });
  });

  it("groups by zone and applies the discount across zones", () => {
    expect(basketShippingCost([gift("FR", 1), gift("DE", 2), gift("US", 1.5)])).toEqual({
      byZone: { HOME: 3.5, EU: 8, NA: 15 },
      subtotal: 26.5,
      discount: 2.65,
      total: 23.85,
    });
  });

  it("rounds each zone before computing the subtotal and discount", () => {
    expect(basketShippingCost([gift("FR", 0.011), gift("DE", 0.011), gift("JP", 0.011)])).toEqual({
      byZone: { HOME: 3.01, EU: 6.01, WORLD: 18.03 },
      subtotal: 27.05,
      discount: 2.71,
      total: 24.34,
    });
  });

  it("rounds the discount to the nearest cent", () => {
    expect(basketShippingCost([gift("FR", 1), gift("FR", 1), gift("FR", 1.1)])).toEqual({
      byZone: { HOME: 4.55 },
      subtotal: 4.55,
      discount: 0.46,
      total: 4.09,
    });
    expect(basketShippingCost([gift("FR", 0.05), gift("FR", 0.05), gift("DE", 1)])).toEqual({
      byZone: { HOME: 3.05, EU: 7 },
      subtotal: 10.05,
      discount: 1.01,
      total: 9.04,
    });
  });

  it("returns zero for an empty basket", () => {
    expect(basketShippingCost([])).toEqual({ byZone: {}, subtotal: 0, discount: 0, total: 0 });
  });

  it.each(["FR", "DE", "US", "JP"])("preserves single-gift shipping for %s", (destination) => {
    const item = gift(destination, 0.333);
    expect(basketShippingCost([item]).total).toBe(shippingCost(item));
  });

  it.each([0, -1, NaN, Infinity, -Infinity])("rejects invalid weight %s", (weightKg) => {
    const item = gift("FR", weightKg);
    expect(() => basketShippingCost([gift("DE", 1), item])).toThrow(RangeError);
    expect(() => shippingCost(item)).toThrow(RangeError);
  });
});
