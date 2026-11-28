import { describe, expect, it } from "vitest";
import { priceParcels } from "../src/pricing.js";
import type { Parcel } from "../src/packing.js";

function parcel(id: string, overrides: Partial<Parcel> = {}): Parcel {
  return {
    id,
    zone: "HOME",
    giftIds: [id],
    weightKg: 1,
    fragile: false,
    oversize: false,
    ...overrides,
  };
}

describe("priceParcels", () => {
  it("prices each zone, rounds each line, and adds both surcharges", () => {
    const pricing = priceParcels([
      parcel("a", { weightKg: 0.333 }),
      parcel("b", { zone: "EU", weightKg: 12, fragile: true, oversize: true }),
      parcel("c", { zone: "NA", weightKg: 1.5 }),
      parcel("d", { zone: "WORLD", weightKg: 2 }),
    ]);
    expect(pricing).toEqual({
      lines: [
        { parcelId: "a", cost: 3.17 },
        { parcelId: "b", cost: 35 },
        { parcelId: "c", cost: 15 },
        { parcelId: "d", cost: 24 },
      ],
      subtotal: 77.17,
      discountRate: 0.05,
      discount: 3.86,
      total: 73.31,
    });
  });

  it.each([
    [0, 0],
    [3, 0],
    [4, 0.05],
    [7, 0.05],
    [8, 0.1],
  ])("applies the volume rate for %i parcels", (count, rate) => {
    const pricing = priceParcels(Array.from({ length: count }, (_, i) => parcel(`${i}`)));
    expect(pricing.discountRate).toBe(rate);
    expect(pricing.subtotal).toBe(count * 3.5);
    expect(pricing.discount).toBe(Math.round(count * 3.5 * rate * 100) / 100);
    expect(pricing.total).toBe(Math.round((pricing.subtotal - pricing.discount) * 100) / 100);
    if (count === 0) expect(pricing.lines).toEqual([]);
  });

  it("caps a large volume discount at twenty euros", () => {
    const pricing = priceParcels(Array.from({ length: 8 }, (_, i) =>
      parcel(`${i}`, { zone: "WORLD", weightKg: 10 }),
    ));
    expect(pricing.subtotal).toBe(384);
    expect(pricing.discount).toBe(20);
    expect(pricing.total).toBe(364);
  });
});
