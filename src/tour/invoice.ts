import type { InvoiceItem, Invoice, InvoiceError, TourResult } from "./types";

const integer = (n: unknown, min: number, max: number): n is number =>
  Number.isSafeInteger(n) && (n as number) >= min && (n as number) <= max;
const id = (s: unknown): s is string => typeof s === "string" && s.length > 0 && s.trim() === s;

export function makeInvoice(items: InvoiceItem[]): TourResult<Invoice, InvoiceError> {
  if (!Array.isArray(items)) return { ok: false, code: "INVALID_INPUT" };
  for (const item of items) {
    if (!item || typeof item !== "object" || Array.isArray(item) || !id(item.id) ||
      !integer(item.quantity, 1, 1000) || !integer(item.unitCents, 0, 1_000_000) ||
      !integer(item.discountPercent, 0, 100) || !integer(item.taxPercent, 0, 100)) return { ok: false, code: "INVALID_INPUT" };
  }
  if (new Set(items.map(i => i.id)).size !== items.length) return { ok: false, code: "DUPLICATE_ID" };
  let netCents = 0, taxCents = 0, totalCents = 0;
  const lines = items.map(item => {
    const gross = item.quantity * item.unitCents;
    const net = gross - Math.floor((gross * item.discountPercent + 50) / 100);
    const tax = Math.floor((net * item.taxPercent + 50) / 100);
    netCents += net; taxCents += tax; totalCents += net + tax;
    return { id: item.id, netCents: net, taxCents: tax, totalCents: net + tax };
  });
  if (netCents > 1_000_000_000 || taxCents > 1_000_000_000 || totalCents > 1_000_000_000) return { ok: false, code: "LIMIT_EXCEEDED" };
  return { ok: true, value: { lines, netCents, taxCents, totalCents } };
}
