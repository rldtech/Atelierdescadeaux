import type { InvoiceItem, Invoice, InvoiceError, TourResult } from "./types";

const integer = (n: unknown, min: number, max: number): n is number =>
  typeof n === "number" && Number.isSafeInteger(n) && n >= min && n <= max;
const id = (s: unknown): s is string => typeof s === "string" && s.length > 0 && s.trim() === s;

export function makeInvoice(items: InvoiceItem[]): TourResult<Invoice, InvoiceError> {
  if (!Array.isArray(items) || Array.from(items).some(i =>
    !i || typeof i !== "object" || Array.isArray(i) || !id(i.id) || !integer(i.quantity, 1, 1000) ||
    !integer(i.unitCents, 0, 1_000_000) || !integer(i.discountPercent, 0, 100) || !integer(i.taxPercent, 0, 100))) {
    return { ok: false, code: "INVALID_INPUT" };
  }
  if (new Set(items.map(i => i.id)).size !== items.length) return { ok: false, code: "DUPLICATE_ID" };
  let netCents = 0, taxCents = 0, totalCents = 0;
  const lines = items.map(i => {
    const gross = i.quantity * i.unitCents;
    const net = gross - Math.floor((gross * i.discountPercent + 50) / 100);
    const tax = Math.floor((net * i.taxPercent + 50) / 100);
    const total = net + tax;
    netCents += net; taxCents += tax; totalCents += total;
    return { id: i.id, netCents: net, taxCents: tax, totalCents: total };
  });
  if (netCents > 1_000_000_000 || taxCents > 1_000_000_000 || totalCents > 1_000_000_000)
    return { ok: false, code: "LIMIT_EXCEEDED" };
  return { ok: true, value: { lines, netCents, taxCents, totalCents } };
}
