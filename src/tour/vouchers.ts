import type { Voucher, VoucherOrder, VoucherPlan, VoucherError, TourResult } from "./types";
const id = (v: unknown): v is string => typeof v === "string" && v.length > 0 && v.trim() === v;
const num = (v: unknown, min: number, max: number): v is number => typeof v === "number" && Number.isSafeInteger(v) && v >= min && v <= max;
const cmp = (a: string, b: string) => a < b ? -1 : a > b ? 1 : 0;
export function applyVouchers(vouchers: Voucher[], orders: VoucherOrder[]): TourResult<VoucherPlan, VoucherError> {
  if (!Array.isArray(vouchers) || !Array.isArray(orders) || !Array.from(vouchers).every(v => v != null && typeof v === "object" && !Array.isArray(v) && id(v.id) && num(v.percent, 0, 100) && num(v.limitCents, 0, 1000000) && num(v.startsDay, 0, 100000) && num(v.endsDay, 0, 100000) && v.startsDay <= v.endsDay && num(v.uses, 0, 1000)) || !Array.from(orders).every(o => o != null && typeof o === "object" && !Array.isArray(o) && id(o.id) && num(o.amountCents, 0, 1000000) && num(o.day, 0, 100000))) return { ok: false, code: "INVALID_INPUT" };
  if (new Set(vouchers.map(v => v.id)).size !== vouchers.length || new Set(orders.map(o => o.id)).size !== orders.length) return { ok: false, code: "DUPLICATE_ID" };
  const states = vouchers.map(v => ({ voucher: v, uses: v.uses }));
  let totalDiscountCents = 0;
  const lines = orders.map(o => {
    const choices = states.filter(s => s.uses > 0 && s.voucher.startsDay <= o.day && o.day <= s.voucher.endsDay).map(s => ({ s, discount: Math.min(s.voucher.limitCents, Math.floor(o.amountCents * s.voucher.percent / 100)) })).filter(c => c.discount > 0).sort((a, b) => b.discount - a.discount || cmp(a.s.voucher.id, b.s.voucher.id));
    const c = choices[0];
    if (c) { c.s.uses--; totalDiscountCents += c.discount; }
    return { id: o.id, voucherId: c?.s.voucher.id ?? null, discountCents: c?.discount ?? 0 };
  });
  return totalDiscountCents > 1000000000 ? { ok: false, code: "LIMIT_EXCEEDED" } : { ok: true, value: { orders: lines, totalDiscountCents, remaining: states.map(s => ({ id: s.voucher.id, uses: s.uses })) } };
}
