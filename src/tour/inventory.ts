import type { InventoryError, InventoryPlan, StockLot, StockOrder, TourResult } from "./types";

const integer = (value: unknown, min: number, max: number): value is number =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= min && value <= max;
const identifier = (value: unknown): value is string =>
  typeof value === "string" && value.length > 0 && value.trim() === value;
const compare = (a: string, b: string): number => a < b ? -1 : a > b ? 1 : 0;

export function allocateInventory(
  lots: StockLot[], orders: StockOrder[], today: number,
): TourResult<InventoryPlan, InventoryError> {
  if (!Array.isArray(lots) || !Array.isArray(orders) || !integer(today, 0, 100000)) {
    return { ok: false, code: "INVALID_INPUT" };
  }
  for (const lot of lots) {
    if (!lot || typeof lot !== "object" || Array.isArray(lot) || !identifier(lot.id) || !identifier(lot.sku) ||
        !integer(lot.quantity, 0, 100000) ||
        (lot.expiresDay !== null && !integer(lot.expiresDay, 0, 100000))) {
      return { ok: false, code: "INVALID_INPUT" };
    }
  }
  for (const order of orders) {
    if (!order || typeof order !== "object" || Array.isArray(order) || !identifier(order.id) || !identifier(order.sku) ||
        !integer(order.quantity, 1, 100000) || !integer(order.priority, -1000, 1000)) {
      return { ok: false, code: "INVALID_INPUT" };
    }
  }
  if (new Set(lots.map(lot => lot.id)).size !== lots.length ||
      new Set(orders.map(order => order.id)).size !== orders.length) {
    return { ok: false, code: "DUPLICATE_ID" };
  }
  const remaining = lots.map(lot => ({ lotId: lot.id, quantity: lot.quantity }));
  const bySku = new Map<string, number[]>();
  lots.forEach((lot, index) => {
    if (lot.expiresDay !== null && lot.expiresDay < today) return;
    const indices = bySku.get(lot.sku) ?? [];
    indices.push(index);
    bySku.set(lot.sku, indices);
  });
  for (const indices of bySku.values()) {
    indices.sort((a, b) =>
      (lots[a]!.expiresDay ?? Infinity) - (lots[b]!.expiresDay ?? Infinity) ||
      compare(lots[a]!.id, lots[b]!.id));
  }
  const allocations: InventoryPlan["allocations"] = [];
  const shortages: InventoryPlan["shortages"] = [];
  const sortedOrders = [...orders].sort((a, b) => b.priority - a.priority || compare(a.id, b.id));
  for (const order of sortedOrders) {
    let needed = order.quantity;
    for (const index of bySku.get(order.sku) ?? []) {
      if (needed === 0) break;
      const quantity = Math.min(needed, remaining[index]!.quantity);
      if (quantity > 0) {
        allocations.push({ orderId: order.id, lotId: lots[index]!.id, quantity });
        remaining[index]!.quantity -= quantity;
        needed -= quantity;
      }
    }
    if (needed > 0) shortages.push({ orderId: order.id, quantity: needed });
  }
  return { ok: true, value: { allocations, shortages, remaining } };
}
