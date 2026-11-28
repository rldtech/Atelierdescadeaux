import type { TourResult, Voucher, VoucherError, VoucherOrder, VoucherPlan } from "./types";

const id = (v: unknown): v is string => typeof v === "string" && v.length > 0 && v.trim() === v;
const integer = (v: unknown, min: number, max: number): v is number =>
  typeof v === "number" && Number.isSafeInteger(v) && v >= min && v <= max;

export function applyVouchers(vouchers: Voucher[], orders: VoucherOrder[]): TourResult<VoucherPlan, VoucherError> {
  if (!Array.isArray(vouchers) || !Array.isArray(orders)) return { ok: false, code: "INVALID_INPUT" };
  for (const v of vouchers) {
    if (!v || typeof v !== "object" || !id(v.id) || !integer(v.percent, 0, 100) ||
      !integer(v.limitCents, 0, 1000000) || !integer(v.startsDay, 0, 100000) ||
      !integer(v.endsDay, 0, 100000) || v.startsDay > v.endsDay || !integer(v.uses, 0, 1000)) {
      return { ok: false, code: "INVALID_INPUT" };
    }
  }
  for (const o of orders) {
    if (!o || typeof o !== "object" || !id(o.id) || !integer(o.amountCents, 0, 1000000) ||
      !integer(o.day, 0, 100000)) return { ok: false, code: "INVALID_INPUT" };
  }
  if (new Set(vouchers.map(v => v.id)).size !== vouchers.length ||
    new Set(orders.map(o => o.id)).size !== orders.length) return { ok: false, code: "DUPLICATE_ID" };
  const remaining = vouchers.map(v => ({ id: v.id, uses: v.uses }));
  const lines: VoucherPlan["orders"] = [];
  let totalDiscountCents = 0;
  for (const o of orders) {
    let best = -1;
    let discountCents = 0;
    vouchers.forEach((v, i) => {
      if (remaining[i]!.uses === 0 || o.day < v.startsDay || o.day > v.endsDay) return;
      const discount = Math.min(v.limitCents, Math.floor(o.amountCents * v.percent / 100));
      if (discount > discountCents || (discount > 0 && discount === discountCents && v.id < vouchers[best]!.id)) {
        best = i;
        discountCents = discount;
      }
    });
    if (best !== -1) remaining[best]!.uses--;
    lines.push({ id: o.id, voucherId: best === -1 ? null : vouchers[best]!.id, discountCents });
    totalDiscountCents += discountCents;
    if (totalDiscountCents > 1000000000) return { ok: false, code: "LIMIT_EXCEEDED" };
  }
  return { ok: true, value: { orders: lines, totalDiscountCents, remaining } };
}
