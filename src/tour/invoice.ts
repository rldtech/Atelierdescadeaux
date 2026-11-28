import type { Invoice, InvoiceError, InvoiceItem, TourResult } from "./types";

const integer = (value: unknown, min: number, max: number): value is number =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= min && value <= max;
const id = (value: unknown): value is string =>
  typeof value === "string" && value.length > 0 && value.trim() === value;

export function makeInvoice(items: InvoiceItem[]): TourResult<Invoice, InvoiceError> {
  if (!Array.isArray(items)) return { ok: false, code: "INVALID_INPUT" };
  for (const item of items) {
    if (!item || typeof item !== "object" || Array.isArray(item) || !id(item.id) ||
      !integer(item.quantity, 1, 1000) || !integer(item.unitCents, 0, 1000000) ||
      !integer(item.discountPercent, 0, 100) || !integer(item.taxPercent, 0, 100)) {
      return { ok: false, code: "INVALID_INPUT" };
    }
  }
  if (new Set(items.map(item => item.id)).size !== items.length) return { ok: false, code: "DUPLICATE_ID" };

  const lines: Invoice["lines"] = [];
  let netCents = 0, taxCents = 0, totalCents = 0;
  for (const item of items) {
    const gross = item.quantity * item.unitCents;
    const discount = Math.floor((gross * item.discountPercent + 50) / 100);
    const net = gross - discount;
    const tax = Math.floor((net * item.taxPercent + 50) / 100);
    const total = net + tax;
    lines.push({ id: item.id, netCents: net, taxCents: tax, totalCents: total });
    netCents += net;
    taxCents += tax;
    totalCents += total;
    if (netCents > 1000000000 || taxCents > 1000000000 || totalCents > 1000000000) {
      return { ok: false, code: "LIMIT_EXCEEDED" };
    }
  }
  return { ok: true, value: { lines, netCents, taxCents, totalCents } };
}
