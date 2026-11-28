import type { StockLot, StockOrder, InventoryPlan, InventoryError, TourResult } from "./types";

const integer = (n: unknown, min: number, max: number): n is number =>
  Number.isSafeInteger(n) && (n as number) >= min && (n as number) <= max;
const id = (s: unknown): s is string => typeof s === "string" && s.length > 0 && s.trim() === s;
const cmp = (a: string, b: string) => a < b ? -1 : a > b ? 1 : 0;

export function allocateInventory(lots: StockLot[], orders: StockOrder[], today: number): TourResult<InventoryPlan, InventoryError> {
  if (!Array.isArray(lots) || !Array.isArray(orders) || !integer(today, 0, 100_000)) return { ok: false, code: "INVALID_INPUT" };
  for (const lot of lots) {
    if (!lot || typeof lot !== "object" || Array.isArray(lot) || !id(lot.id) || !id(lot.sku) ||
      !integer(lot.quantity, 0, 100_000) || !(lot.expiresDay === null || integer(lot.expiresDay, 0, 100_000))) return { ok: false, code: "INVALID_INPUT" };
  }
  for (const order of orders) {
    if (!order || typeof order !== "object" || Array.isArray(order) || !id(order.id) || !id(order.sku) ||
      !integer(order.quantity, 1, 100_000) || !integer(order.priority, -1000, 1000)) return { ok: false, code: "INVALID_INPUT" };
  }
  if (new Set(lots.map(l => l.id)).size !== lots.length || new Set(orders.map(o => o.id)).size !== orders.length) return { ok: false, code: "DUPLICATE_ID" };
  const stock = lots.map(lot => ({ ...lot }));
  const eligible = stock.filter(lot => lot.expiresDay === null || lot.expiresDay >= today)
    .sort((a, b) => (a.expiresDay ?? Infinity) - (b.expiresDay ?? Infinity) || cmp(a.id, b.id));
  const allocations: InventoryPlan["allocations"] = [];
  const shortages: InventoryPlan["shortages"] = [];
  for (const order of [...orders].sort((a, b) => b.priority - a.priority || cmp(a.id, b.id))) {
    let needed = order.quantity;
    for (const lot of eligible) {
      if (lot.sku !== order.sku || lot.quantity === 0) continue;
      const quantity = Math.min(needed, lot.quantity);
      if (quantity === 0) break;
      allocations.push({ orderId: order.id, lotId: lot.id, quantity });
      lot.quantity -= quantity;
      needed -= quantity;
    }
    if (needed > 0) shortages.push({ orderId: order.id, quantity: needed });
  }
  return { ok: true, value: { allocations, shortages, remaining: stock.map(lot => ({ lotId: lot.id, quantity: lot.quantity })) } };
}
