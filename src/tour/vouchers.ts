import type { TourResult, Voucher, VoucherError, VoucherOrder, VoucherPlan } from "./types";

const integer = (value: unknown, min: number, max: number): value is number =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= min && value <= max;
const identifier = (value: unknown): value is string =>
  typeof value === "string" && value.length > 0 && value.trim() === value;

export function applyVouchers(vouchers: Voucher[], orders: VoucherOrder[]): TourResult<VoucherPlan, VoucherError> {
  if (!Array.isArray(vouchers) || !Array.isArray(orders)) return { ok: false, code: "INVALID_INPUT" };
  for (const voucher of vouchers) {
    if (!voucher || typeof voucher !== "object" || Array.isArray(voucher) || !identifier(voucher.id) ||
      !integer(voucher.percent, 0, 100) || !integer(voucher.limitCents, 0, 1_000_000) ||
      !integer(voucher.startsDay, 0, 100_000) || !integer(voucher.endsDay, 0, 100_000) ||
      voucher.startsDay > voucher.endsDay || !integer(voucher.uses, 0, 1000)) return { ok: false, code: "INVALID_INPUT" };
  }
  for (const order of orders) {
    if (!order || typeof order !== "object" || Array.isArray(order) || !identifier(order.id) ||
      !integer(order.amountCents, 0, 1_000_000) || !integer(order.day, 0, 100_000)) return { ok: false, code: "INVALID_INPUT" };
  }
  if (new Set(vouchers.map((voucher) => voucher.id)).size !== vouchers.length ||
    new Set(orders.map((order) => order.id)).size !== orders.length) return { ok: false, code: "DUPLICATE_ID" };
  const remaining = vouchers.map((voucher) => ({ id: voucher.id, uses: voucher.uses }));
  const result: VoucherPlan = { orders: [], totalDiscountCents: 0, remaining };
  for (const order of orders) {
    let best = -1;
    let discountCents = 0;
    for (let i = 0; i < vouchers.length; i++) {
      const voucher = vouchers[i]!;
      if (remaining[i]!.uses === 0 || order.day < voucher.startsDay || order.day > voucher.endsDay) continue;
      const discount = Math.min(voucher.limitCents, Math.floor(order.amountCents * voucher.percent / 100));
      if (discount > discountCents || (discount > 0 && discount === discountCents && best !== -1 && voucher.id < vouchers[best]!.id)) {
        best = i;
        discountCents = discount;
      }
    }
    if (best !== -1) remaining[best]!.uses--;
    result.orders.push({ id: order.id, voucherId: best === -1 ? null : vouchers[best]!.id, discountCents });
    result.totalDiscountCents += discountCents;
    if (result.totalDiscountCents > 1_000_000_000) return { ok: false, code: "LIMIT_EXCEEDED" };
  }
  return { ok: true, value: result };
}
