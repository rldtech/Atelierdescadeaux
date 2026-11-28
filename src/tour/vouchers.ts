import type { Voucher, VoucherOrder, VoucherPlan, VoucherError, TourResult } from "./types";
const integer = (n: unknown, min: number, max: number) => typeof n === "number" && Number.isSafeInteger(n) && n >= min && n <= max;
const id = (s: unknown) => typeof s === "string" && s.length > 0 && s.trim() === s;
const cmp = (a: string, b: string) => a < b ? -1 : a > b ? 1 : 0;
export function applyVouchers(vouchers: Voucher[], orders: VoucherOrder[]): TourResult<VoucherPlan, VoucherError> {
  if (!Array.isArray(vouchers) || !Array.isArray(orders) || !Array.from(vouchers).every(v => v !== null && typeof v === "object" && !Array.isArray(v) && id(v.id) && integer(v.percent, 0, 100) && integer(v.limitCents, 0, 1000000) && integer(v.startsDay, 0, 100000) && integer(v.endsDay, 0, 100000) && v.startsDay <= v.endsDay && integer(v.uses, 0, 1000)) || !Array.from(orders).every(o => o !== null && typeof o === "object" && !Array.isArray(o) && id(o.id) && integer(o.amountCents, 0, 1000000) && integer(o.day, 0, 100000))) return { ok: false, code: "INVALID_INPUT" };
  if (new Set(vouchers.map(v => v.id)).size !== vouchers.length || new Set(orders.map(o => o.id)).size !== orders.length) return { ok: false, code: "DUPLICATE_ID" };
  const state = vouchers.map(v => ({ ...v }));
  let totalDiscountCents = 0;
  const result = orders.map(o => {
    const candidates = state.filter(v => v.uses > 0 && v.startsDay <= o.day && v.endsDay >= o.day).map(v => ({ v, discount: Math.min(v.limitCents, Math.floor(o.amountCents * v.percent / 100)) })).filter(c => c.discount > 0).sort((a, b) => b.discount - a.discount || cmp(a.v.id, b.v.id));
    const chosen = candidates[0];
    if (chosen) { chosen.v.uses--; totalDiscountCents += chosen.discount; }
    return { id: o.id, voucherId: chosen?.v.id ?? null, discountCents: chosen?.discount ?? 0 };
  });
  return totalDiscountCents > 1000000000 ? { ok: false, code: "LIMIT_EXCEEDED" } : { ok: true, value: { orders: result, totalDiscountCents, remaining: state.map(v => ({ id: v.id, uses: v.uses })) } };
}
