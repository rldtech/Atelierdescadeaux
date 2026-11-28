import { describe, expect, it } from "vitest";
import { makeInvoice } from "../src/tour/invoice";
import type { InvoiceItem } from "../src/tour/types";

describe("makeInvoice", () => {
  it("rounds discounts and taxes half up per line without mutating input", () => {
    const items: InvoiceItem[] = [
      { id: "one", quantity: 1, unitCents: 5, discountPercent: 10, taxPercent: 50 },
      { id: "two", quantity: 1, unitCents: 1, discountPercent: 0, taxPercent: 50 },
      { id: "free", quantity: 2, unitCents: 100, discountPercent: 100, taxPercent: 100 },
    ];
    items.forEach(Object.freeze); Object.freeze(items);
    expect(makeInvoice(items)).toEqual({ ok: true, value: {
      lines: [
        { id: "one", netCents: 4, taxCents: 2, totalCents: 6 },
        { id: "two", netCents: 1, taxCents: 1, totalCents: 2 },
        { id: "free", netCents: 0, taxCents: 0, totalCents: 0 },
      ], netCents: 5, taxCents: 3, totalCents: 8,
    } });
    expect(makeInvoice([])).toEqual({ ok: true, value: { lines: [], netCents: 0, taxCents: 0, totalCents: 0 } });
  });

  it("enforces inclusive total limit after input and duplicate errors", () => {
    const item: InvoiceItem = { id: "x", quantity: 1000, unitCents: 1000000, discountPercent: 0, taxPercent: 0 };
    expect(makeInvoice([item]).ok).toBe(true);
    expect(makeInvoice([item, { ...item, id: "y", quantity: 1, unitCents: 1 }])).toEqual({ ok: false, code: "LIMIT_EXCEEDED" });
    expect(makeInvoice([item, { ...item, taxPercent: 100 }])).toEqual({ ok: false, code: "DUPLICATE_ID" });
    expect(makeInvoice([item, item, { ...item, id: "bad", discountPercent: 101 }])).toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(makeInvoice([{ ...item, quantity: Number.MAX_SAFE_INTEGER + 1 }])).toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(makeInvoice(new Array(1))).toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(makeInvoice([null as unknown as InvoiceItem])).toEqual({ ok: false, code: "INVALID_INPUT" });
  });
});
