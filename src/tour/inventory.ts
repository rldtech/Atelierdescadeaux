import type { StockLot, StockOrder, InventoryPlan, InventoryError, TourResult } from "./types";

const id = (v: unknown): v is string => typeof v === "string" && v.length > 0 && v.trim() === v;
const int = (v: unknown, min: number, max: number): v is number => Number.isSafeInteger(v) && (v as number) >= min && (v as number) <= max;
const cmp = (a: string, b: string) => a < b ? -1 : a > b ? 1 : 0;

export function allocateInventory(lots: StockLot[], orders: StockOrder[], today: number): TourResult<InventoryPlan, InventoryError> {
  if (!int(today, 0, 100000) || !Array.isArray(lots) || !Array.isArray(orders) || !Array.from(lots).every(l => l !== null && typeof l === "object" && id(l.id) && id(l.sku) && int(l.quantity, 0, 100000) && (l.expiresDay === null || int(l.expiresDay, 0, 100000))) || !Array.from(orders).every(o => o !== null && typeof o === "object" && id(o.id) && id(o.sku) && int(o.quantity, 1, 100000) && int(o.priority, -1000, 1000))) return { ok: false, code: "INVALID_INPUT" };
  if (new Set(lots.map(l => l.id)).size !== lots.length || new Set(orders.map(o => o.id)).size !== orders.length) return { ok: false, code: "DUPLICATE_ID" };
  const stock = lots.map(l => ({ ...l }));
  const sortedLots = [...stock].sort((a, b) => (a.expiresDay ?? Infinity) - (b.expiresDay ?? Infinity) || cmp(a.id, b.id));
  const allocations: InventoryPlan["allocations"] = [], shortages: InventoryPlan["shortages"] = [];
  for (const order of [...orders].sort((a, b) => b.priority - a.priority || cmp(a.id, b.id))) {
    let needed = order.quantity;
    for (const lot of sortedLots) {
      if (needed === 0) break;
      if (lot.sku !== order.sku || (lot.expiresDay !== null && lot.expiresDay < today)) continue;
      const quantity = Math.min(needed, lot.quantity);
      if (quantity > 0) { allocations.push({ orderId: order.id, lotId: lot.id, quantity }); lot.quantity -= quantity; needed -= quantity; }
    }
    if (needed > 0) shortages.push({ orderId: order.id, quantity: needed });
  }
  return { ok: true, value: { allocations, shortages, remaining: stock.map(l => ({ lotId: l.id, quantity: l.quantity })) } };
}
