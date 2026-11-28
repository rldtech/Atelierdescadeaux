import { describe, expect, it } from "vitest";
import { allocateInventory } from "../src/tour/inventory";

describe("allocateInventory", () => {
  it("allocates by priority, expiry and id, retaining expired and empty lots", () => {
    const lots = [
      { id: "z", sku: "a", quantity: 3, expiresDay: null },
      { id: "expired", sku: "a", quantity: 7, expiresDay: 4 },
      { id: "b", sku: "a", quantity: 2, expiresDay: 5 },
      { id: "a", sku: "a", quantity: 1, expiresDay: 5 },
      { id: "empty", sku: "b", quantity: 0, expiresDay: null },
    ];
    const orders = [
      { id: "low", sku: "a", quantity: 5, priority: 0 },
      { id: "high", sku: "a", quantity: 2, priority: 1 },
      { id: "none", sku: "b", quantity: 1, priority: 0 },
    ];
    const snapshot = structuredClone({ lots, orders });
    expect(allocateInventory(lots, orders, 5)).toEqual({ ok: true, value: {
      allocations: [
        { orderId: "high", lotId: "a", quantity: 1 },
        { orderId: "high", lotId: "b", quantity: 1 },
        { orderId: "low", lotId: "b", quantity: 1 },
        { orderId: "low", lotId: "z", quantity: 3 },
      ],
      shortages: [{ orderId: "low", quantity: 1 }, { orderId: "none", quantity: 1 }],
      remaining: [
        { lotId: "z", quantity: 0 }, { lotId: "expired", quantity: 7 },
        { lotId: "b", quantity: 0 }, { lotId: "a", quantity: 0 },
        { lotId: "empty", quantity: 0 },
      ],
    } });
    expect({ lots, orders }).toEqual(snapshot);
  });

  it("validates all input before reporting duplicate ids, separately per array", () => {
    const lot = { id: "x", sku: "s", quantity: 1, expiresDay: null };
    const order = { id: "x", sku: "s", quantity: 1, priority: 0 };
    expect(allocateInventory([lot], [order], 0).ok).toBe(true);
    expect(allocateInventory([lot, lot], [order], 0)).toEqual({ ok: false, code: "DUPLICATE_ID" });
    expect(allocateInventory([lot, lot], [{ ...order, priority: NaN }], 0)).toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(allocateInventory([lot, , lot] as typeof lot[], [], 0)).toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(allocateInventory([{ ...lot, expiresDay: undefined } as never], [], 0)).toEqual({ ok: false, code: "INVALID_INPUT" });
  });

  it("rejects arrays masquerading as lot or order records", () => {
    const lot = { id: "x", sku: "s", quantity: 1, expiresDay: null };
    const order = { id: "x", sku: "s", quantity: 1, priority: 0 };
    expect(allocateInventory([Object.assign([], lot)], [], 0)).toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(allocateInventory([lot, lot], [Object.assign([], order)], 0)).toEqual({ ok: false, code: "INVALID_INPUT" });
  });
});
