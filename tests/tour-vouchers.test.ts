import { describe, expect, it } from "vitest";
import { applyVouchers } from "../src/tour/vouchers";

describe("applyVouchers", () => {
  it("chooses positive maximal discounts with caps, tie breaks and inclusive dates", () => {
    const vouchers = [
      { id: "z", percent: 50, limitCents: 30, startsDay: 2, endsDay: 3, uses: 1 },
      { id: "a", percent: 30, limitCents: 100, startsDay: 2, endsDay: 3, uses: 1 },
      { id: "zero", percent: 0, limitCents: 100, startsDay: 0, endsDay: 10, uses: 1 },
    ].map(value => Object.freeze(value));
    const orders = [
      { id: "a", amountCents: 100, day: 2 }, { id: "b", amountCents: 100, day: 3 },
      { id: "c", amountCents: 100, day: 4 },
    ].map(value => Object.freeze(value));
    Object.freeze(vouchers); Object.freeze(orders);
    expect(applyVouchers(vouchers, orders)).toEqual({ ok: true, value: {
      orders: [{ id: "a", voucherId: "a", discountCents: 30 },
        { id: "b", voucherId: "z", discountCents: 30 }, { id: "c", voucherId: null, discountCents: 0 }],
      totalDiscountCents: 60,
      remaining: [{ id: "z", uses: 0 }, { id: "a", uses: 0 }, { id: "zero", uses: 1 }],
    } });
  });

  it("applies the total limit after input and duplicate validation", () => {
    const voucher = { id: "v", percent: 100, limitCents: 1000000, startsDay: 0, endsDay: 0, uses: 1000 };
    const other = { ...voucher, id: "w", uses: 1 };
    const orders = Array.from({ length: 1001 }, (_, i) => ({ id: String(i), amountCents: 1000000, day: 0 }));
    expect(applyVouchers([voucher, other], orders.slice(0, 1000)).ok).toBe(true);
    expect(applyVouchers([voucher, other], orders)).toEqual({ ok: false, code: "LIMIT_EXCEEDED" });
    expect(applyVouchers([voucher, voucher], orders)).toEqual({ ok: false, code: "DUPLICATE_ID" });
    expect(applyVouchers([voucher, voucher], [{ id: "x", amountCents: NaN, day: 0 }])).toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(applyVouchers([], new Array(1))).toEqual({ ok: false, code: "INVALID_INPUT" });
  });

  it("rounds down without consuming vouchers for zero discounts", () => {
    expect(applyVouchers([{ id: "v", percent: 50, limitCents: 10, startsDay: 0, endsDay: 1, uses: 1 }], [
      { id: "small", amountCents: 1, day: 0 }, { id: "large", amountCents: 3, day: 1 },
    ])).toEqual({ ok: true, value: {
      orders: [{ id: "small", voucherId: null, discountCents: 0 }, { id: "large", voucherId: "v", discountCents: 1 }],
      totalDiscountCents: 1, remaining: [{ id: "v", uses: 0 }],
    } });
  });
});
