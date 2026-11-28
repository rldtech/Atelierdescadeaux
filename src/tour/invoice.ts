import type { InvoiceItem, Invoice, InvoiceError, TourResult } from "./types";

const id = (v: unknown): v is string => typeof v === "string" && v.length > 0 && v.trim() === v;
const int = (v: unknown, min: number, max: number): v is number => Number.isSafeInteger(v) && (v as number) >= min && (v as number) <= max;

export function makeInvoice(items: InvoiceItem[]): TourResult<Invoice, InvoiceError> {
  if (!Array.isArray(items) || !Array.from(items).every(i => i !== null && typeof i === "object" && id(i.id) && int(i.quantity, 1, 1000) && int(i.unitCents, 0, 1000000) && int(i.discountPercent, 0, 100) && int(i.taxPercent, 0, 100))) return { ok: false, code: "INVALID_INPUT" };
  if (new Set(items.map(i => i.id)).size !== items.length) return { ok: false, code: "DUPLICATE_ID" };
  let netCents = 0, taxCents = 0, totalCents = 0;
  const lines = items.map(i => {
    const gross = i.quantity * i.unitCents;
    const net = gross - Math.floor((gross * i.discountPercent + 50) / 100);
    const tax = Math.floor((net * i.taxPercent + 50) / 100), total = net + tax;
    netCents += net; taxCents += tax; totalCents += total;
    return { id: i.id, netCents: net, taxCents: tax, totalCents: total };
  });
  return netCents > 1000000000 || taxCents > 1000000000 || totalCents > 1000000000 ? { ok: false, code: "LIMIT_EXCEEDED" } : { ok: true, value: { lines, netCents, taxCents, totalCents } };
}
