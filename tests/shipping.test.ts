import { describe, expect, it } from "vitest";
import { shippingCost } from "../src/shipping.js";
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
