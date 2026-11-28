import type { InventoryError, InventoryPlan, StockLot, StockOrder, TourResult } from "./types";

const integer = (value: unknown, min: number, max: number): value is number =>
  Number.isSafeInteger(value) && (value as number) >= min && (value as number) <= max;
const id = (value: unknown): value is string =>
  typeof value === "string" && value.length > 0 && value.trim() === value;
const compare = (a: string, b: string): number => a < b ? -1 : a > b ? 1 : 0;

export function allocateInventory(lots: StockLot[], orders: StockOrder[], today: number): TourResult<InventoryPlan, InventoryError> {
  if (!Array.isArray(lots) || !Array.isArray(orders) || !integer(today, 0, 100_000)) return { ok: false, code: "INVALID_INPUT" };
  const ls = Array.from(lots), os = Array.from(orders);
  if (!ls.every(l => l !== null && typeof l === "object" && !Array.isArray(l) && id(l.id) && id(l.sku) &&
    integer(l.quantity, 0, 100_000) && (l.expiresDay === null || integer(l.expiresDay, 0, 100_000))) ||
    !os.every(o => o !== null && typeof o === "object" && !Array.isArray(o) && id(o.id) && id(o.sku) &&
      integer(o.quantity, 1, 100_000) && integer(o.priority, -1000, 1000))) {
    return { ok: false, code: "INVALID_INPUT" };
  }
  if (new Set(ls.map(l => l.id)).size !== ls.length || new Set(os.map(o => o.id)).size !== os.length) {
    return { ok: false, code: "DUPLICATE_ID" };
  }
  const remaining = ls.map(l => ({ lot: l, quantity: l.quantity }));
  const sortedLots = remaining.slice().sort((a, b) =>
    (a.lot.expiresDay ?? Infinity) - (b.lot.expiresDay ?? Infinity) || compare(a.lot.id, b.lot.id));
  const allocations: InventoryPlan["allocations"] = [], shortages: InventoryPlan["shortages"] = [];
  for (const order of os.slice().sort((a, b) => b.priority - a.priority || compare(a.id, b.id))) {
    let needed = order.quantity;
    for (const stock of sortedLots) {
      if (needed === 0) break;
      if (stock.lot.sku !== order.sku || (stock.lot.expiresDay !== null && stock.lot.expiresDay < today)) continue;
      const quantity = Math.min(needed, stock.quantity);
      if (quantity > 0) {
        allocations.push({ orderId: order.id, lotId: stock.lot.id, quantity });
        needed -= quantity;
        stock.quantity -= quantity;
      }
    }
    if (needed > 0) shortages.push({ orderId: order.id, quantity: needed });
  }
  return { ok: true, value: { allocations, shortages, remaining: remaining.map(s => ({ lotId: s.lot.id, quantity: s.quantity })) } };
}
