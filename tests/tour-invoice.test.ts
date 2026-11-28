import { describe, expect, it } from "vitest";
import { makeInvoice } from "../src/tour/invoice";

describe("makeInvoice", () => {
  it("rounds discounts and taxes per line with halves upward", () => {
    const items = [
      { id: "a", quantity: 1, unitCents: 5, discountPercent: 10, taxPercent: 50 },
      { id: "b", quantity: 1, unitCents: 1, discountPercent: 0, taxPercent: 50 },
    ];
    const snapshot = structuredClone(items);
    expect(makeInvoice(items)).toEqual({ ok: true, value: {
      lines: [
        { id: "a", netCents: 4, taxCents: 2, totalCents: 6 },
        { id: "b", netCents: 1, taxCents: 1, totalCents: 2 },
      ], netCents: 5, taxCents: 3, totalCents: 8,
    } });
    expect(items).toEqual(snapshot);
  });
  it("accepts the inclusive limit and rejects greater totals after input checks", () => {
    const item = { id: "a", quantity: 1000, unitCents: 1000000, discountPercent: 0, taxPercent: 0 };
    expect(makeInvoice([item]).ok).toBe(true);
    expect(makeInvoice([item, { ...item, id: "b", quantity: 1 }])).toEqual({ ok: false, code: "LIMIT_EXCEEDED" });
    expect(makeInvoice([item, item])).toEqual({ ok: false, code: "DUPLICATE_ID" });
    expect(makeInvoice([item, item, { ...item, id: "b", taxPercent: 101 }])).toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(makeInvoice([null] as never)).toEqual({ ok: false, code: "INVALID_INPUT" });
  });
  it("rejects an array masquerading as an item", () => {
    const item = { id: "a", quantity: 1, unitCents: 0, discountPercent: 0, taxPercent: 0 };
    expect(makeInvoice([item, item, Object.assign([], item)])).toEqual({ ok: false, code: "INVALID_INPUT" });
  });
});
