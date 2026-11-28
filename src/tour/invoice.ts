import type { Invoice, InvoiceError, InvoiceItem, TourResult } from "./types";

const id = (v: unknown): v is string => typeof v === "string" && v.length > 0 && v.trim() === v;
const integer = (v: unknown, min: number, max: number): v is number =>
  typeof v === "number" && Number.isSafeInteger(v) && v >= min && v <= max;
const object = (v: unknown): v is Record<string, unknown> => v !== null && typeof v === "object" && !Array.isArray(v);

export function makeInvoice(items: InvoiceItem[]): TourResult<Invoice, InvoiceError> {
  try {
    if (!Array.isArray(items)) return { ok: false, code: "INVALID_INPUT" };
    for (const item of items) {
      if (!object(item) || !id(item.id) || !integer(item.quantity, 1, 1000) ||
          !integer(item.unitCents, 0, 1000000) || !integer(item.discountPercent, 0, 100) ||
          !integer(item.taxPercent, 0, 100)) return { ok: false, code: "INVALID_INPUT" };
    }
    if (new Set(items.map(item => item.id)).size !== items.length) return { ok: false, code: "DUPLICATE_ID" };
    const value: Invoice = { lines: [], netCents: 0, taxCents: 0, totalCents: 0 };
    for (const item of items) {
      const gross = item.quantity * item.unitCents;
      const netCents = gross - Math.floor((gross * item.discountPercent + 50) / 100);
      const taxCents = Math.floor((netCents * item.taxPercent + 50) / 100);
      const totalCents = netCents + taxCents;
      value.lines.push({ id: item.id, netCents, taxCents, totalCents });
      value.netCents += netCents;
      value.taxCents += taxCents;
      value.totalCents += totalCents;
      if (value.netCents > 1000000000 || value.taxCents > 1000000000 || value.totalCents > 1000000000)
        return { ok: false, code: "LIMIT_EXCEEDED" };
    }
    return { ok: true, value };
  } catch {
    return { ok: false, code: "INVALID_INPUT" };
  }
}
