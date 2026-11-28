import type { TollPassage, TollReport, TollError, TourResult } from "./types";
const id = (v: unknown): v is string => typeof v === "string" && v.length > 0 && v.trim() === v;
const num = (v: unknown, min: number, max: number): v is number => typeof v === "number" && Number.isSafeInteger(v) && v >= min && v <= max;
export function calculateTolls(passages: TollPassage[], dailyCapCents: number): TourResult<TollReport, TollError> {
  if (!Array.isArray(passages) || !num(dailyCapCents, 0, 1000000) || !Array.from(passages).every(p => p != null && typeof p === "object" && !Array.isArray(p) && id(p.id) && num(p.day, 0, 100000) && num(p.amountCents, 0, 1000000) && typeof p.exempt === "boolean")) return { ok: false, code: "INVALID_INPUT" };
  if (new Set(passages.map(p => p.id)).size !== passages.length) return { ok: false, code: "DUPLICATE_ID" };
  const charged = new Map<number, number>(); let totalCents = 0;
  const lines = passages.map(p => {
    const spent = charged.get(p.day) ?? 0, chargedCents = p.exempt ? 0 : Math.min(p.amountCents, dailyCapCents - spent);
    charged.set(p.day, spent + chargedCents); totalCents += chargedCents;
    return { id: p.id, chargedCents };
  });
  return totalCents > 1000000000 ? { ok: false, code: "LIMIT_EXCEEDED" } : { ok: true, value: { passages: lines, totalCents } };
}
