import type { RationPlan, RationRequest, RationsError, TourResult } from "./types";

const id = (v: unknown): v is string => typeof v === "string" && v.length > 0 && v.trim() === v;
const integer = (v: unknown, min: number, max: number): v is number =>
  typeof v === "number" && Number.isSafeInteger(v) && v >= min && v <= max;
const object = (v: unknown): v is Record<string, unknown> => v !== null && typeof v === "object" && !Array.isArray(v);
const compare = (a: string, b: string): number => a < b ? -1 : a > b ? 1 : 0;

export function allocateRations(requests: RationRequest[], stock: number): TourResult<RationPlan, RationsError> {
  try {
    if (!Array.isArray(requests) || !integer(stock, 0, 1000000)) return { ok: false, code: "INVALID_INPUT" };
    for (const request of requests) {
      if (!object(request) || !id(request.id) || !integer(request.quantity, 1, 1000) ||
          !integer(request.minimum, 1, request.quantity) || !integer(request.priority, -1000, 1000))
        return { ok: false, code: "INVALID_INPUT" };
    }
    if (new Set(requests.map(r => r.id)).size !== requests.length) return { ok: false, code: "DUPLICATE_ID" };
    const value: RationPlan = { fulfilled: [], rejected: [], remaining: stock };
    const sorted = requests.slice().sort((a, b) => b.priority - a.priority || compare(a.id, b.id));
    for (const request of sorted) {
      if (value.remaining < request.minimum) value.rejected.push(request.id);
      else {
        const quantity = Math.min(request.quantity, value.remaining);
        value.remaining -= quantity;
        value.fulfilled.push({ id: request.id, quantity });
      }
    }
    return { ok: true, value };
  } catch {
    return { ok: false, code: "INVALID_INPUT" };
  }
}
