import type { TourResult, Voucher, VoucherError, VoucherOrder, VoucherPlan } from "./types";

const isId = (value: unknown): value is string =>
  typeof value === "string" && value.length > 0 && value.trim() === value;
const inRange = (value: unknown, min: number, max: number): value is number =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= min && value <= max;
const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const compare = (a: string, b: string): number => a < b ? -1 : a > b ? 1 : 0;

export function applyVouchers(
  vouchers: Voucher[], orders: VoucherOrder[],
): TourResult<VoucherPlan, VoucherError> {
  if (!Array.isArray(vouchers) || !Array.isArray(orders)) return { ok: false, code: "INVALID_INPUT" };
  for (const voucher of vouchers) {
    if (!isRecord(voucher) || !isId(voucher.id) || !inRange(voucher.percent, 0, 100) ||
        !inRange(voucher.limitCents, 0, 1000000) || !inRange(voucher.startsDay, 0, 100000) ||
        !inRange(voucher.endsDay, 0, 100000) || voucher.startsDay > voucher.endsDay ||
        !inRange(voucher.uses, 0, 1000)) return { ok: false, code: "INVALID_INPUT" };
  }
  for (const order of orders) {
    if (!isRecord(order) || !isId(order.id) || !inRange(order.amountCents, 0, 1000000) ||
        !inRange(order.day, 0, 100000)) return { ok: false, code: "INVALID_INPUT" };
  }
  if (new Set(vouchers.map(v => v.id)).size !== vouchers.length ||
      new Set(orders.map(o => o.id)).size !== orders.length) {
    return { ok: false, code: "DUPLICATE_ID" };
  }
  const remaining = vouchers.map(v => ({ id: v.id, uses: v.uses }));
  const lines: VoucherPlan["orders"] = [];
  let totalDiscountCents = 0;
  for (const order of orders) {
    let bestIndex = -1;
    let bestDiscount = 0;
    for (let index = 0; index < vouchers.length; index++) {
      const voucher = vouchers[index]!;
      if (remaining[index]!.uses === 0 || order.day < voucher.startsDay || order.day > voucher.endsDay) continue;
      const discount = Math.min(voucher.limitCents, Math.floor(order.amountCents * voucher.percent / 100));
      if (discount > bestDiscount || (discount > 0 && discount === bestDiscount &&
          bestIndex >= 0 && compare(voucher.id, vouchers[bestIndex]!.id) < 0)) {
        bestDiscount = discount;
        bestIndex = index;
      }
    }
    const voucherId = bestIndex < 0 ? null : vouchers[bestIndex]!.id;
    if (bestIndex >= 0) remaining[bestIndex]!.uses--;
    totalDiscountCents += bestDiscount;
    if (totalDiscountCents > 1000000000) return { ok: false, code: "LIMIT_EXCEEDED" };
    lines.push({ id: order.id, voucherId, discountCents: bestDiscount });
  }
  return { ok: true, value: { orders: lines, totalDiscountCents, remaining } };
}
