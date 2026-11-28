import type { RationRequest, RationPlan, RationsError, TourResult } from "./types";

const id = (v: unknown): v is string => typeof v === "string" && v.length > 0 && v.trim() === v;
const int = (v: unknown, min: number, max: number): v is number => Number.isSafeInteger(v) && (v as number) >= min && (v as number) <= max;
const cmp = (a: string, b: string) => a < b ? -1 : a > b ? 1 : 0;

export function allocateRations(requests: RationRequest[], stock: number): TourResult<RationPlan, RationsError> {
  if (!int(stock, 0, 1000000) || !Array.isArray(requests) || !Array.from(requests).every(r => r !== null && typeof r === "object" && id(r.id) && int(r.quantity, 1, 1000) && int(r.minimum, 1, r.quantity) && int(r.priority, -1000, 1000))) return { ok: false, code: "INVALID_INPUT" };
  if (new Set(requests.map(r => r.id)).size !== requests.length) return { ok: false, code: "DUPLICATE_ID" };
  let remaining = stock;
  const fulfilled: RationPlan["fulfilled"] = [], rejected: string[] = [];
  for (const r of [...requests].sort((a, b) => b.priority - a.priority || cmp(a.id, b.id))) {
    if (remaining < r.minimum) rejected.push(r.id);
    else { const quantity = Math.min(remaining, r.quantity); fulfilled.push({ id: r.id, quantity }); remaining -= quantity; }
  }
  return { ok: true, value: { fulfilled, rejected, remaining } };
}
