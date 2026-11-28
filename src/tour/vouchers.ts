import type { Voucher, VoucherOrder, VoucherPlan, VoucherError, TourResult } from "./types";

const integer = (n: unknown, min: number, max: number): n is number =>
  typeof n === "number" && Number.isSafeInteger(n) && n >= min && n <= max;
const id = (s: unknown): s is string => typeof s === "string" && s.length > 0 && s.trim() === s;
const compare = (a: string, b: string): number => a < b ? -1 : a > b ? 1 : 0;

export function applyVouchers(vouchers: Voucher[], orders: VoucherOrder[]): TourResult<VoucherPlan, VoucherError> {
  if (!Array.isArray(vouchers) || !Array.isArray(orders) ||
    !Array.from(vouchers).every(v => v !== null && typeof v === "object" && !Array.isArray(v) && id(v.id) &&
      integer(v.percent, 0, 100) && integer(v.limitCents, 0, 1_000_000) && integer(v.startsDay, 0, 100000) &&
      integer(v.endsDay, 0, 100000) && v.startsDay <= v.endsDay && integer(v.uses, 0, 1000)) ||
    !Array.from(orders).every(o => o !== null && typeof o === "object" && !Array.isArray(o) && id(o.id) &&
      integer(o.amountCents, 0, 1_000_000) && integer(o.day, 0, 100000))) return { ok: false, code: "INVALID_INPUT" };
  if (new Set(vouchers.map(v => v.id)).size !== vouchers.length || new Set(orders.map(o => o.id)).size !== orders.length)
    return { ok: false, code: "DUPLICATE_ID" };
  const remaining = vouchers.map(v => ({ id: v.id, uses: v.uses }));
  let totalDiscountCents = 0;
  const lines: VoucherPlan["orders"] = [];
  for (const order of orders) {
    let best = -1, discountCents = 0;
    vouchers.forEach((v, i) => {
      if (remaining[i]!.uses === 0 || order.day < v.startsDay || order.day > v.endsDay) return;
      const discount = Math.min(v.limitCents, Math.floor(order.amountCents * v.percent / 100));
      if (discount > discountCents || (discount > 0 && discount === discountCents && compare(v.id, vouchers[best]!.id) < 0)) {
        best = i;
        discountCents = discount;
      }
    });
    if (best >= 0) remaining[best]!.uses--;
    totalDiscountCents += discountCents;
    lines.push({ id: order.id, voucherId: best < 0 ? null : vouchers[best]!.id, discountCents });
  }
  if (totalDiscountCents > 1_000_000_000) return { ok: false, code: "LIMIT_EXCEEDED" };
  return { ok: true, value: { orders: lines, totalDiscountCents, remaining } };
}
