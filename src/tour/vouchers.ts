import type { TourResult, Voucher, VoucherError, VoucherOrder, VoucherPlan } from "./types";

const id = (v: unknown): v is string => typeof v === "string" && v.length > 0 && v.trim() === v;
const integer = (v: unknown, min: number, max: number): v is number =>
  typeof v === "number" && Number.isSafeInteger(v) && v >= min && v <= max;
const object = (v: unknown): v is Record<string, unknown> => v !== null && typeof v === "object" && !Array.isArray(v);
const compare = (a: string, b: string): number => a < b ? -1 : a > b ? 1 : 0;

export function applyVouchers(vouchers: Voucher[], orders: VoucherOrder[]): TourResult<VoucherPlan, VoucherError> {
  try {
    if (!Array.isArray(vouchers) || !Array.isArray(orders)) return { ok: false, code: "INVALID_INPUT" };
    for (const voucher of vouchers) {
      if (!object(voucher) || !id(voucher.id) || !integer(voucher.percent, 0, 100) ||
          !integer(voucher.limitCents, 0, 1000000) || !integer(voucher.startsDay, 0, 100000) ||
          !integer(voucher.endsDay, 0, 100000) || voucher.startsDay > voucher.endsDay ||
          !integer(voucher.uses, 0, 1000)) return { ok: false, code: "INVALID_INPUT" };
    }
    for (const order of orders) {
      if (!object(order) || !id(order.id) || !integer(order.amountCents, 0, 1000000) ||
          !integer(order.day, 0, 100000)) return { ok: false, code: "INVALID_INPUT" };
    }
    if (new Set(vouchers.map(v => v.id)).size !== vouchers.length || new Set(orders.map(o => o.id)).size !== orders.length)
      return { ok: false, code: "DUPLICATE_ID" };
    const remaining = vouchers.map(v => ({ id: v.id, uses: v.uses }));
    const value: VoucherPlan = { orders: [], totalDiscountCents: 0, remaining };
    for (const order of orders) {
      let selected = -1, discount = 0;
      for (let i = 0; i < vouchers.length; i++) {
        const voucher = vouchers[i]!;
        if (remaining[i]!.uses === 0 || order.day < voucher.startsDay || order.day > voucher.endsDay) continue;
        const candidate = Math.min(voucher.limitCents, Math.floor(order.amountCents * voucher.percent / 100));
        if (candidate > discount || (candidate > 0 && candidate === discount && selected >= 0 &&
          compare(voucher.id, vouchers[selected]!.id) < 0)) { selected = i; discount = candidate; }
      }
      if (selected >= 0) remaining[selected]!.uses--;
      value.orders.push({ id: order.id, voucherId: selected < 0 ? null : vouchers[selected]!.id, discountCents: discount });
      value.totalDiscountCents += discount;
      if (value.totalDiscountCents > 1000000000) return { ok: false, code: "LIMIT_EXCEEDED" };
    }
    return { ok: true, value };
  } catch {
    return { ok: false, code: "INVALID_INPUT" };
  }
}
