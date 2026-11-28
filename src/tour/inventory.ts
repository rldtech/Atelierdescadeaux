import type { StockLot, StockOrder, InventoryPlan, InventoryError, TourResult } from "./types";

const integer = (n: unknown, min: number, max: number): n is number =>
  typeof n === "number" && Number.isSafeInteger(n) && n >= min && n <= max;
const id = (s: unknown): s is string => typeof s === "string" && s.length > 0 && s.trim() === s;
const compare = (a: string, b: string): number => a < b ? -1 : a > b ? 1 : 0;

export function allocateInventory(lots: StockLot[], orders: StockOrder[], today: number): TourResult<InventoryPlan, InventoryError> {
  if (!Array.isArray(lots) || !Array.isArray(orders) || !integer(today, 0, 100_000)) return { ok: false, code: "INVALID_INPUT" };
  for (const l of lots) {
    if (!l || typeof l !== "object" || Array.isArray(l) || !id(l.id) || !id(l.sku) ||
        !integer(l.quantity, 0, 100_000) || (l.expiresDay !== null && !integer(l.expiresDay, 0, 100_000)))
      return { ok: false, code: "INVALID_INPUT" };
  }
  for (const o of orders) {
    if (!o || typeof o !== "object" || Array.isArray(o) || !id(o.id) || !id(o.sku) ||
        !integer(o.quantity, 1, 100_000) || !integer(o.priority, -1000, 1000))
      return { ok: false, code: "INVALID_INPUT" };
  }
  if (new Set(lots.map(l => l.id)).size !== lots.length || new Set(orders.map(o => o.id)).size !== orders.length)
    return { ok: false, code: "DUPLICATE_ID" };
  const remaining = lots.map(l => ({ lotId: l.id, quantity: l.quantity }));
  const orderedLots = lots.map((lot, index) => ({ lot, index }))
    .filter(({ lot }) => lot.expiresDay === null || lot.expiresDay >= today)
    .sort((a, b) => (a.lot.expiresDay ?? Infinity) - (b.lot.expiresDay ?? Infinity) || compare(a.lot.id, b.lot.id));
  const allocations: InventoryPlan["allocations"] = [];
  const shortages: InventoryPlan["shortages"] = [];
  for (const order of [...orders].sort((a, b) => b.priority - a.priority || compare(a.id, b.id))) {
    let needed = order.quantity;
    for (const { lot, index } of orderedLots) {
      if (lot.sku !== order.sku || needed === 0) continue;
      const balance = remaining[index]!;
      const quantity = Math.min(needed, balance.quantity);
      if (quantity > 0) {
        allocations.push({ orderId: order.id, lotId: lot.id, quantity });
        balance.quantity -= quantity;
        needed -= quantity;
      }
    }
    if (needed > 0) shortages.push({ orderId: order.id, quantity: needed });
  }
  return { ok: true, value: { allocations, shortages, remaining } };
}
