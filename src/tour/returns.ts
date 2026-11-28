import type { SoldItem, ReturnRequest, ReturnsReport, ReturnsError, TourResult } from "./types";
const id = (v: unknown): v is string => typeof v === "string" && v.length > 0 && v.trim() === v;
const num = (v: unknown, min: number, max: number): v is number => typeof v === "number" && Number.isSafeInteger(v) && v >= min && v <= max;
export function processReturns(items: SoldItem[], requests: ReturnRequest[]): TourResult<ReturnsReport, ReturnsError> {
  if (!Array.isArray(items) || !Array.isArray(requests) || !Array.from(items).every(i => i != null && typeof i === "object" && !Array.isArray(i) && id(i.id) && num(i.quantity, 1, 1000) && num(i.unitCents, 0, 1000000) && typeof i.refundable === "boolean") || !Array.from(requests).every(r => r != null && typeof r === "object" && !Array.isArray(r) && id(r.id) && id(r.itemId) && num(r.quantity, 1, 1000) && num(r.daysAfterPurchase, 0, 100000))) return { ok: false, code: "INVALID_INPUT" };
  if (new Set(items.map(i => i.id)).size !== items.length || new Set(requests.map(r => r.id)).size !== requests.length) return { ok: false, code: "DUPLICATE_ID" };
  const stock = new Map(items.map(i => [i.id, { item: i, quantity: i.quantity }]));
  let totalCents = 0;
  const decisions: ReturnsReport["decisions"] = requests.map(r => {
    const s = stock.get(r.itemId);
    const reason = !s ? "unknown" : !s.item.refundable ? "final-sale" : r.daysAfterPurchase > 30 ? "expired" : r.quantity > s.quantity ? "quantity" : "accepted";
    const refundCents = reason === "accepted" && s ? r.quantity * s.item.unitCents : 0;
    if (reason === "accepted" && s) s.quantity -= r.quantity;
    totalCents += refundCents;
    return { id: r.id, accepted: reason === "accepted", refundCents, reason };
  });
  return totalCents > 1000000000 ? { ok: false, code: "LIMIT_EXCEEDED" } : { ok: true, value: { decisions, totalCents } };
}
