import type { ReturnRequest, ReturnsError, ReturnsReport, SoldItem, TourResult } from "./types";

const integer = (n: unknown, min: number, max: number): n is number =>
  typeof n === "number" && Number.isSafeInteger(n) && n >= min && n <= max;
const id = (v: unknown): v is string => typeof v === "string" && v.length > 0 && v.trim() === v;

export function processReturns(items: SoldItem[], requests: ReturnRequest[]): TourResult<ReturnsReport, ReturnsError> {
  if (!Array.isArray(items) || !Array.isArray(requests)) return { ok: false, code: "INVALID_INPUT" };
  for (const item of items) {
    if (!item || typeof item !== "object" || !id(item.id) || !integer(item.quantity, 1, 1000) ||
      !integer(item.unitCents, 0, 1000000) || typeof item.refundable !== "boolean") return { ok: false, code: "INVALID_INPUT" };
  }
  for (const r of requests) {
    if (!r || typeof r !== "object" || !id(r.id) || !id(r.itemId) || !integer(r.quantity, 1, 1000) ||
      !integer(r.daysAfterPurchase, 0, 100000)) return { ok: false, code: "INVALID_INPUT" };
  }
  if (new Set(items.map(i => i.id)).size !== items.length || new Set(requests.map(r => r.id)).size !== requests.length) {
    return { ok: false, code: "DUPLICATE_ID" };
  }
  const available = new Map(items.map(item => [item.id, { item, remaining: item.quantity }]));
  const decisions: ReturnsReport["decisions"] = [];
  let totalCents = 0;
  for (const r of requests) {
    const entry = available.get(r.itemId);
    const reason = !entry ? "unknown" : !entry.item.refundable ? "final-sale" :
      r.daysAfterPurchase > 30 ? "expired" : r.quantity > entry.remaining ? "quantity" : "accepted";
    const refundCents = reason === "accepted" && entry ? r.quantity * entry.item.unitCents : 0;
    if (reason === "accepted" && entry) entry.remaining -= r.quantity;
    totalCents += refundCents;
    if (totalCents > 1000000000) return { ok: false, code: "LIMIT_EXCEEDED" };
    decisions.push({ id: r.id, accepted: reason === "accepted", refundCents, reason });
  }
  return { ok: true, value: { decisions, totalCents } };
}
