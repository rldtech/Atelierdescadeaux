import type { SoldItem, ReturnRequest, ReturnsReport, ReturnsError, TourResult } from "./types";
const integer = (n: unknown, min: number, max: number) => typeof n === "number" && Number.isSafeInteger(n) && n >= min && n <= max;
const id = (s: unknown) => typeof s === "string" && s.length > 0 && s.trim() === s;
export function processReturns(items: SoldItem[], requests: ReturnRequest[]): TourResult<ReturnsReport, ReturnsError> {
  if (!Array.isArray(items) || !Array.isArray(requests) || !Array.from(items).every(i => i !== null && typeof i === "object" && !Array.isArray(i) && id(i.id) && integer(i.quantity, 1, 1000) && integer(i.unitCents, 0, 1000000) && typeof i.refundable === "boolean") || !Array.from(requests).every(r => r !== null && typeof r === "object" && !Array.isArray(r) && id(r.id) && id(r.itemId) && integer(r.quantity, 1, 1000) && integer(r.daysAfterPurchase, 0, 100000))) return { ok: false, code: "INVALID_INPUT" };
  if (new Set(items.map(i => i.id)).size !== items.length || new Set(requests.map(r => r.id)).size !== requests.length) return { ok: false, code: "DUPLICATE_ID" };
  const available = new Map(items.map(i => [i.id, { ...i }]));
  let totalCents = 0;
  const decisions: ReturnsReport["decisions"] = requests.map(r => {
    const item = available.get(r.itemId);
    const reason = !item ? "unknown" : !item.refundable ? "final-sale" : r.daysAfterPurchase > 30 ? "expired" : r.quantity > item.quantity ? "quantity" : "accepted";
    const refundCents = reason === "accepted" && item ? r.quantity * item.unitCents : 0;
    if (reason === "accepted" && item) item.quantity -= r.quantity;
    totalCents += refundCents;
    return { id: r.id, accepted: reason === "accepted", refundCents, reason };
  });
  return totalCents > 1000000000 ? { ok: false, code: "LIMIT_EXCEEDED" } : { ok: true, value: { decisions, totalCents } };
}
