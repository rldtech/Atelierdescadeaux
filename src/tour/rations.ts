import type { RationRequest, RationPlan, RationsError, TourResult } from "./types";
const integer = (n: unknown, min: number, max: number) => typeof n === "number" && Number.isSafeInteger(n) && n >= min && n <= max;
const id = (s: unknown) => typeof s === "string" && s.length > 0 && s.trim() === s;
const cmp = (a: string, b: string) => a < b ? -1 : a > b ? 1 : 0;
export function allocateRations(requests: RationRequest[], stock: number): TourResult<RationPlan, RationsError> {
  if (!integer(stock, 0, 1000000) || !Array.isArray(requests) || !Array.from(requests).every(r => r !== null && typeof r === "object" && !Array.isArray(r) && id(r.id) && integer(r.quantity, 1, 1000) && integer(r.minimum, 1, 1000) && r.minimum <= r.quantity && integer(r.priority, -1000, 1000))) return { ok: false, code: "INVALID_INPUT" };
  if (new Set(requests.map(r => r.id)).size !== requests.length) return { ok: false, code: "DUPLICATE_ID" };
  let remaining = stock;
  const fulfilled: RationPlan["fulfilled"] = [], rejected: string[] = [];
  for (const r of [...requests].sort((a, b) => b.priority - a.priority || cmp(a.id, b.id))) {
    if (remaining < r.minimum) rejected.push(r.id);
    else { const quantity = Math.min(remaining, r.quantity); remaining -= quantity; fulfilled.push({ id: r.id, quantity }); }
  }
  return { ok: true, value: { fulfilled, rejected, remaining } };
}
