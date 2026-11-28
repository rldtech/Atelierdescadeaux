import type { InventoryError, InventoryPlan, StockLot, StockOrder, TourResult } from "./types";

const integer = (value: unknown, min: number, max: number): value is number =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= min && value <= max;
const identifier = (value: unknown): value is string =>
  typeof value === "string" && value.length > 0 && value.trim() === value;
const compareId = (a: string, b: string): number => a < b ? -1 : a > b ? 1 : 0;

export function allocateInventory(
  lots: StockLot[], orders: StockOrder[], today: number,
): TourResult<InventoryPlan, InventoryError> {
  if (!Array.isArray(lots) || !Array.isArray(orders) || !integer(today, 0, 100_000)) {
    return { ok: false, code: "INVALID_INPUT" };
  }
  for (const lot of lots) {
    if (!lot || typeof lot !== "object" || !identifier(lot.id) || !identifier(lot.sku) ||
      !integer(lot.quantity, 0, 100_000) ||
      !(lot.expiresDay === null || integer(lot.expiresDay, 0, 100_000))) {
      return { ok: false, code: "INVALID_INPUT" };
    }
  }
  for (const order of orders) {
    if (!order || typeof order !== "object" || !identifier(order.id) || !identifier(order.sku) ||
      !integer(order.quantity, 1, 100_000) || !integer(order.priority, -1000, 1000)) {
      return { ok: false, code: "INVALID_INPUT" };
    }
  }
  if (new Set(lots.map((lot) => lot.id)).size !== lots.length ||
    new Set(orders.map((order) => order.id)).size !== orders.length) {
    return { ok: false, code: "DUPLICATE_ID" };
  }
  const stock = lots.map((lot) => ({ ...lot }));
  const usable = stock.filter((lot) => lot.expiresDay === null || lot.expiresDay >= today)
    .sort((a, b) => (a.expiresDay ?? Infinity) - (b.expiresDay ?? Infinity) || compareId(a.id, b.id));
  const sortedOrders = [...orders].sort((a, b) => b.priority - a.priority || compareId(a.id, b.id));
  const allocations: InventoryPlan["allocations"] = [];
  const shortages: InventoryPlan["shortages"] = [];
  for (const order of sortedOrders) {
    let needed = order.quantity;
    for (const lot of usable) {
      if (needed === 0) break;
      if (lot.sku !== order.sku || lot.quantity === 0) continue;
      const quantity = Math.min(needed, lot.quantity);
      needed -= quantity;
      lot.quantity -= quantity;
      allocations.push({ orderId: order.id, lotId: lot.id, quantity });
    }
    if (needed > 0) shortages.push({ orderId: order.id, quantity: needed });
  }
  return {
    ok: true,
    value: { allocations, shortages, remaining: stock.map((lot) => ({ lotId: lot.id, quantity: lot.quantity })) },
  };
}
