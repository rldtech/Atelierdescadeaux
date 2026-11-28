import type { SoldItem, ReturnRequest, ReturnsReport, ReturnsError, TourResult } from "./types";

const integer = (n: unknown, min: number, max: number): n is number =>
  typeof n === "number" && Number.isSafeInteger(n) && n >= min && n <= max;
const id = (s: unknown): s is string => typeof s === "string" && s.length > 0 && s.trim() === s;

export function processReturns(items: SoldItem[], requests: ReturnRequest[]): TourResult<ReturnsReport, ReturnsError> {
  if (!Array.isArray(items) || !Array.isArray(requests) || Array.from(items).some(i =>
    !i || typeof i !== "object" || Array.isArray(i) || !id(i.id) || !integer(i.quantity, 1, 1000) ||
    !integer(i.unitCents, 0, 1_000_000) || typeof i.refundable !== "boolean") ||
    Array.from(requests).some(r => !r || typeof r !== "object" || Array.isArray(r) || !id(r.id) || !id(r.itemId) ||
      !integer(r.quantity, 1, 1000) || !integer(r.daysAfterPurchase, 0, 100000))) {
    return { ok: false, code: "INVALID_INPUT" };
  }
  if (new Set(items.map(i => i.id)).size !== items.length || new Set(requests.map(r => r.id)).size !== requests.length)
    return { ok: false, code: "DUPLICATE_ID" };
  const stock = new Map(items.map(item => [item.id, { item, remaining: item.quantity }]));
  let totalCents = 0;
  const decisions: ReturnsReport["decisions"] = requests.map(r => {
    const entry = stock.get(r.itemId);
    const reason = !entry ? "unknown" : !entry.item.refundable ? "final-sale" :
      r.daysAfterPurchase > 30 ? "expired" : r.quantity > entry.remaining ? "quantity" : "accepted";
    const refundCents = reason === "accepted" && entry ? r.quantity * entry.item.unitCents : 0;
    if (reason === "accepted" && entry) entry.remaining -= r.quantity;
    totalCents += refundCents;
    return { id: r.id, accepted: reason === "accepted", refundCents, reason };
  });
  if (totalCents > 1_000_000_000) return { ok: false, code: "LIMIT_EXCEEDED" };
  return { ok: true, value: { decisions, totalCents } };
}
