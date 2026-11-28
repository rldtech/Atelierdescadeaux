import type { RationPlan, RationRequest, RationsError, TourResult } from "./types";

const integer = (value: unknown, min: number, max: number): value is number =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= min && value <= max;
const id = (value: unknown): value is string =>
  typeof value === "string" && value.length > 0 && value.trim() === value;
const compare = (a: string, b: string): number => a < b ? -1 : a > b ? 1 : 0;

export function allocateRations(requests: RationRequest[], stock: number): TourResult<RationPlan, RationsError> {
  if (!Array.isArray(requests) || !integer(stock, 0, 1_000_000)) return { ok: false, code: "INVALID_INPUT" };
  for (const request of requests) {
    if (!request || typeof request !== "object" || !id(request.id) ||
      !integer(request.quantity, 1, 1000) || !integer(request.minimum, 1, request.quantity) ||
      !integer(request.priority, -1000, 1000)) return { ok: false, code: "INVALID_INPUT" };
  }
  if (new Set(requests.map((request) => request.id)).size !== requests.length) return { ok: false, code: "DUPLICATE_ID" };
  const fulfilled: RationPlan["fulfilled"] = [], rejected: string[] = [];
  let remaining = stock;
  for (const request of [...requests].sort((a, b) => b.priority - a.priority || compare(a.id, b.id))) {
    if (remaining < request.minimum) { rejected.push(request.id); continue; }
    const quantity = Math.min(request.quantity, remaining);
    remaining -= quantity;
    fulfilled.push({ id: request.id, quantity });
  }
  return { ok: true, value: { fulfilled, rejected, remaining } };
}
