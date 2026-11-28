import type { StockLot, StockOrder, InventoryPlan, InventoryError, TourResult } from "./types";
const integer = (n: unknown, min: number, max: number) => typeof n === "number" && Number.isSafeInteger(n) && n >= min && n <= max;
const id = (s: unknown) => typeof s === "string" && s.length > 0 && s.trim() === s;
const cmp = (a: string, b: string) => a < b ? -1 : a > b ? 1 : 0;
export function allocateInventory(lots: StockLot[], orders: StockOrder[], today: number): TourResult<InventoryPlan, InventoryError> {
  if (!integer(today, 0, 100000) || !Array.isArray(lots) || !Array.isArray(orders) || !Array.from(lots).every(l => l !== null && typeof l === "object" && !Array.isArray(l) && id(l.id) && id(l.sku) && integer(l.quantity, 0, 100000) && (l.expiresDay === null || integer(l.expiresDay, 0, 100000))) || !Array.from(orders).every(o => o !== null && typeof o === "object" && !Array.isArray(o) && id(o.id) && id(o.sku) && integer(o.quantity, 1, 100000) && integer(o.priority, -1000, 1000))) return { ok: false, code: "INVALID_INPUT" };
  if (new Set(lots.map(l => l.id)).size !== lots.length || new Set(orders.map(o => o.id)).size !== orders.length) return { ok: false, code: "DUPLICATE_ID" };
  const stock = lots.map(l => ({ ...l }));
  const available = stock.filter(l => l.expiresDay === null || l.expiresDay >= today).sort((a, b) => (a.expiresDay ?? Infinity) - (b.expiresDay ?? Infinity) || cmp(a.id, b.id));
  const allocations: InventoryPlan["allocations"] = [], shortages: InventoryPlan["shortages"] = [];
  for (const order of [...orders].sort((a, b) => b.priority - a.priority || cmp(a.id, b.id))) {
    let needed = order.quantity;
    for (const lot of available) {
      if (lot.sku !== order.sku || needed === 0 || lot.quantity === 0) continue;
      const quantity = Math.min(needed, lot.quantity);
      needed -= quantity; lot.quantity -= quantity;
      allocations.push({ orderId: order.id, lotId: lot.id, quantity });
    }
    if (needed > 0) shortages.push({ orderId: order.id, quantity: needed });
  }
  return { ok: true, value: { allocations, shortages, remaining: stock.map(l => ({ lotId: l.id, quantity: l.quantity })) } };
}
