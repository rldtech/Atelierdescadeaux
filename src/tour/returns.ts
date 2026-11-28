import type { ReturnRequest, ReturnsError, ReturnsReport, SoldItem, TourResult } from "./types";

const integer = (value: unknown, min: number, max: number): value is number =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= min && value <= max;
const id = (value: unknown): value is string =>
  typeof value === "string" && value.length > 0 && value.trim() === value;

export function processReturns(items: SoldItem[], requests: ReturnRequest[]): TourResult<ReturnsReport, ReturnsError> {
  if (!Array.isArray(items) || !Array.isArray(requests)) return { ok: false, code: "INVALID_INPUT" };
  for (const item of items) {
    if (!item || typeof item !== "object" || !id(item.id) || !integer(item.quantity, 1, 1000) ||
      !integer(item.unitCents, 0, 1_000_000) || typeof item.refundable !== "boolean") {
      return { ok: false, code: "INVALID_INPUT" };
    }
  }
  for (const request of requests) {
    if (!request || typeof request !== "object" || !id(request.id) || !id(request.itemId) ||
      !integer(request.quantity, 1, 1000) || !integer(request.daysAfterPurchase, 0, 100_000)) {
      return { ok: false, code: "INVALID_INPUT" };
    }
  }
  if (new Set(items.map((item) => item.id)).size !== items.length ||
    new Set(requests.map((request) => request.id)).size !== requests.length) return { ok: false, code: "DUPLICATE_ID" };
  const stock = new Map(items.map((item) => [item.id, { item, remaining: item.quantity }]));
  const decisions: ReturnsReport["decisions"] = [];
  let totalCents = 0;
  for (const request of requests) {
    const entry = stock.get(request.itemId);
    let reason: ReturnsReport["decisions"][number]["reason"];
    if (!entry) reason = "unknown";
    else if (!entry.item.refundable) reason = "final-sale";
    else if (request.daysAfterPurchase > 30) reason = "expired";
    else if (request.quantity > entry.remaining) reason = "quantity";
    else reason = "accepted";
    let refundCents = 0;
    if (reason === "accepted" && entry) {
      entry.remaining -= request.quantity;
      refundCents = request.quantity * entry.item.unitCents;
      totalCents += refundCents;
      if (totalCents > 1_000_000_000) return { ok: false, code: "LIMIT_EXCEEDED" };
    }
    decisions.push({ id: request.id, accepted: reason === "accepted", refundCents, reason });
  }
  return { ok: true, value: { decisions, totalCents } };
}
