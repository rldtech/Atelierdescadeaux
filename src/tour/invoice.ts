import type { InvoiceItem, Invoice, InvoiceError, TourResult } from "./types";
const id = (v: unknown): v is string => typeof v === "string" && v.length > 0 && v.trim() === v;
const num = (v: unknown, min: number, max: number): v is number => typeof v === "number" && Number.isSafeInteger(v) && v >= min && v <= max;
export function makeInvoice(items: InvoiceItem[]): TourResult<Invoice, InvoiceError> {
  if (!Array.isArray(items) || !Array.from(items).every(i => i != null && typeof i === "object" && !Array.isArray(i) && id(i.id) && num(i.quantity, 1, 1000) && num(i.unitCents, 0, 1000000) && num(i.discountPercent, 0, 100) && num(i.taxPercent, 0, 100))) return { ok: false, code: "INVALID_INPUT" };
  if (new Set(items.map(i => i.id)).size !== items.length) return { ok: false, code: "DUPLICATE_ID" };
  const lines = items.map(i => { const gross = i.quantity * i.unitCents, netCents = gross - Math.round(gross * i.discountPercent / 100), taxCents = Math.round(netCents * i.taxPercent / 100); return { id: i.id, netCents, taxCents, totalCents: netCents + taxCents }; });
  const netCents = lines.reduce((s, l) => s + l.netCents, 0), taxCents = lines.reduce((s, l) => s + l.taxCents, 0), totalCents = lines.reduce((s, l) => s + l.totalCents, 0);
  return netCents > 1000000000 || taxCents > 1000000000 || totalCents > 1000000000 ? { ok: false, code: "LIMIT_EXCEEDED" } : { ok: true, value: { lines, netCents, taxCents, totalCents } };
}
