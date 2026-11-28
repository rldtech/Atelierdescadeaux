import type { StockLot, StockOrder, InventoryPlan, InventoryError, TourResult } from "./types";
const id = (v: unknown): v is string => typeof v === "string" && v.length > 0 && v.trim() === v;
const num = (v: unknown, min: number, max: number): v is number => typeof v === "number" && Number.isSafeInteger(v) && v >= min && v <= max;
const cmp = (a: string, b: string) => a < b ? -1 : a > b ? 1 : 0;
export function allocateInventory(lots: StockLot[], orders: StockOrder[], today: number): TourResult<InventoryPlan, InventoryError> {
  if (!Array.isArray(lots) || !Array.isArray(orders) || !num(today, 0, 100000) || !Array.from(lots).every(l => l != null && typeof l === "object" && !Array.isArray(l) && id(l.id) && id(l.sku) && num(l.quantity, 0, 100000) && (l.expiresDay === null || num(l.expiresDay, 0, 100000))) || !Array.from(orders).every(o => o != null && typeof o === "object" && !Array.isArray(o) && id(o.id) && id(o.sku) && num(o.quantity, 1, 100000) && num(o.priority, -1000, 1000))) return { ok: false, code: "INVALID_INPUT" };
  if (new Set(lots.map(l => l.id)).size !== lots.length || new Set(orders.map(o => o.id)).size !== orders.length) return { ok: false, code: "DUPLICATE_ID" };
  const quantities = new Map(lots.map(l => [l.id, l.quantity]));
  const sortedLots = [...lots].filter(l => l.expiresDay === null || l.expiresDay >= today).sort((a, b) => (a.expiresDay ?? Infinity) - (b.expiresDay ?? Infinity) || cmp(a.id, b.id));
  const allocations: InventoryPlan["allocations"] = [], shortages: InventoryPlan["shortages"] = [];
  for (const o of [...orders].sort((a, b) => b.priority - a.priority || cmp(a.id, b.id))) {
    let needed = o.quantity;
    for (const l of sortedLots) {
      if (l.sku !== o.sku || needed === 0) continue;
      const quantity = Math.min(needed, quantities.get(l.id) ?? 0);
      if (quantity > 0) { allocations.push({ orderId: o.id, lotId: l.id, quantity }); quantities.set(l.id, (quantities.get(l.id) ?? 0) - quantity); needed -= quantity; }
    }
    if (needed > 0) shortages.push({ orderId: o.id, quantity: needed });
  }
  return { ok: true, value: { allocations, shortages, remaining: lots.map(l => ({ lotId: l.id, quantity: quantities.get(l.id) ?? 0 })) } };
}
