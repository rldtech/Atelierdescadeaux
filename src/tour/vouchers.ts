import type { Voucher, VoucherOrder, VoucherPlan, VoucherError, TourResult } from "./types";

const integer = (n: unknown, min: number, max: number): n is number =>
  Number.isSafeInteger(n) && (n as number) >= min && (n as number) <= max;
const id = (s: unknown): s is string => typeof s === "string" && s.length > 0 && s.trim() === s;
const cmp = (a: string, b: string) => a < b ? -1 : a > b ? 1 : 0;

export function applyVouchers(vouchers: Voucher[], orders: VoucherOrder[]): TourResult<VoucherPlan, VoucherError> {
  if (!Array.isArray(vouchers) || !Array.isArray(orders)) return { ok: false, code: "INVALID_INPUT" };
  for (const voucher of vouchers) {
    if (!voucher || typeof voucher !== "object" || Array.isArray(voucher) || !id(voucher.id) ||
      !integer(voucher.percent, 0, 100) || !integer(voucher.limitCents, 0, 1_000_000) ||
      !integer(voucher.startsDay, 0, 100_000) || !integer(voucher.endsDay, 0, 100_000) ||
      voucher.startsDay > voucher.endsDay || !integer(voucher.uses, 0, 1000)) return { ok: false, code: "INVALID_INPUT" };
  }
  for (const order of orders) {
    if (!order || typeof order !== "object" || Array.isArray(order) || !id(order.id) ||
      !integer(order.amountCents, 0, 1_000_000) || !integer(order.day, 0, 100_000)) return { ok: false, code: "INVALID_INPUT" };
  }
  if (new Set(vouchers.map(v => v.id)).size !== vouchers.length || new Set(orders.map(o => o.id)).size !== orders.length) return { ok: false, code: "DUPLICATE_ID" };
  const stock = vouchers.map(v => ({ ...v }));
  let totalDiscountCents = 0;
  const lines = orders.map(order => {
    const candidates = stock.filter(v => v.uses > 0 && v.startsDay <= order.day && order.day <= v.endsDay)
      .map(v => ({ voucher: v, discount: Math.min(v.limitCents, Math.floor(order.amountCents * v.percent / 100)) }))
      .filter(c => c.discount > 0)
      .sort((a, b) => b.discount - a.discount || cmp(a.voucher.id, b.voucher.id));
    const chosen = candidates[0];
    if (!chosen) return { id: order.id, voucherId: null, discountCents: 0 };
    chosen.voucher.uses--;
    totalDiscountCents += chosen.discount;
    return { id: order.id, voucherId: chosen.voucher.id, discountCents: chosen.discount };
  });
  if (totalDiscountCents > 1_000_000_000) return { ok: false, code: "LIMIT_EXCEEDED" };
  return { ok: true, value: { orders: lines, totalDiscountCents, remaining: stock.map(v => ({ id: v.id, uses: v.uses })) } };
}
