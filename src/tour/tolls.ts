import type { TollPassage, TollReport, TollError, TourResult } from "./types";

const id = (v: unknown): v is string => typeof v === "string" && v.length > 0 && v.trim() === v;
const int = (v: unknown, min: number, max: number): v is number => Number.isSafeInteger(v) && (v as number) >= min && (v as number) <= max;

export function calculateTolls(passages: TollPassage[], dailyCapCents: number): TourResult<TollReport, TollError> {
  if (!int(dailyCapCents, 0, 1000000) || !Array.isArray(passages) || !Array.from(passages).every(p => p !== null && typeof p === "object" && id(p.id) && int(p.day, 0, 100000) && int(p.amountCents, 0, 1000000) && typeof p.exempt === "boolean")) return { ok: false, code: "INVALID_INPUT" };
  if (new Set(passages.map(p => p.id)).size !== passages.length) return { ok: false, code: "DUPLICATE_ID" };
  const days = new Map<number, number>();
  let totalCents = 0;
  const result = passages.map(p => {
    const used = days.get(p.day) ?? 0;
    const chargedCents = p.exempt ? 0 : Math.min(p.amountCents, dailyCapCents - used);
    days.set(p.day, used + chargedCents); totalCents += chargedCents;
    return { id: p.id, chargedCents };
  });
  return totalCents > 1000000000 ? { ok: false, code: "LIMIT_EXCEEDED" } : { ok: true, value: { passages: result, totalCents } };
}
