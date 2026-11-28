import { describe, expect, it } from "vitest";
import { priceParcels } from "../src/pricing.js";
import type { Parcel } from "../src/packing.js";

const parcel = (id: string, overrides: Partial<Parcel> = {}): Parcel => ({
  id,
  zone: "HOME",
  giftIds: [id],
  weightKg: 1,
  fragile: false,
  oversize: false,
  ...overrides,
});

describe("priceParcels", () => {
  it("returns an empty zero-valued pricing", () => {
    expect(priceParcels([])).toEqual({
      lines: [], subtotal: 0, discountRate: 0, discount: 0, total: 0,
    });
  });

  it("uses each zone's rate, rounds each line, and adds both surcharges", () => {
    expect(priceParcels([
      parcel("home", { weightKg: 0.333 }),
      parcel("eu", { zone: "EU", weightKg: 1.234, fragile: true, oversize: true }),
      parcel("na", { zone: "NA", weightKg: 1.234 }),
      parcel("world", { zone: "WORLD", weightKg: 1.234 }),
    ])).toEqual({
      lines: [
        { parcelId: "home", cost: 3.17 },
        { parcelId: "eu", cost: 24.23 },
        { parcelId: "na", cost: 14.47 },
        { parcelId: "world", cost: 21.7 },
      ],
      subtotal: 63.57,
      discountRate: 0.05,
      discount: 3.18,
      total: 60.39,
    });
  });

  it.each([
    [1, 0, 0, 3.5],
    [3, 0, 0, 10.5],
    [4, 0.05, 0.7, 13.3],
    [7, 0.05, 1.23, 23.27],
    [8, 0.1, 2.8, 25.2],
  ])("applies the correct tier to %i parcels", (count, discountRate, discount, total) => {
    const pricing = priceParcels(Array.from({ length: count }, (_, i) => parcel(`${i}`)));
    expect(pricing.discountRate).toBe(discountRate);
    expect(pricing.discount).toBe(discount);
    expect(pricing.total).toBe(total);
  });

  it("rounds the discount after summing rounded lines", () => {
    const pricing = priceParcels(Array.from({ length: 4 }, (_, i) => parcel(`${i}`, { weightKg: 1.25 })));
    expect(pricing.lines.map((line) => line.cost)).toEqual([3.63, 3.63, 3.63, 3.63]);
    expect(pricing.subtotal).toBe(14.52);
    expect(pricing.discount).toBe(0.73);
    expect(pricing.total).toBe(13.79);
  });

  it("caps the discount at twenty euros", () => {
    const pricing = priceParcels(Array.from({ length: 8 }, (_, i) =>
      parcel(`${i}`, { zone: "WORLD", weightKg: 10 })));
    expect(pricing.subtotal).toBe(384);
    expect(pricing.discountRate).toBe(0.1);
    expect(pricing.discount).toBe(20);
    expect(pricing.total).toBe(364);
  });
});
