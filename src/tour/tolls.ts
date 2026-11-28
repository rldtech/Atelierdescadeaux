import type { TollPassage, TollReport, TollError, TourResult } from "./types";
const integer = (n: unknown, min: number, max: number) => typeof n === "number" && Number.isSafeInteger(n) && n >= min && n <= max;
const id = (s: unknown) => typeof s === "string" && s.length > 0 && s.trim() === s;
export function calculateTolls(passages: TollPassage[], dailyCapCents: number): TourResult<TollReport, TollError> {
  if (!integer(dailyCapCents, 0, 1000000) || !Array.isArray(passages) || !Array.from(passages).every(p => p !== null && typeof p === "object" && !Array.isArray(p) && id(p.id) && integer(p.day, 0, 100000) && integer(p.amountCents, 0, 1000000) && typeof p.exempt === "boolean")) return { ok: false, code: "INVALID_INPUT" };
  if (new Set(passages.map(p => p.id)).size !== passages.length) return { ok: false, code: "DUPLICATE_ID" };
  const spent = new Map<number, number>();
  let totalCents = 0;
  const result = passages.map(p => {
    const previous = spent.get(p.day) ?? 0;
    const chargedCents = p.exempt ? 0 : Math.min(p.amountCents, dailyCapCents - previous);
    spent.set(p.day, previous + chargedCents); totalCents += chargedCents;
    return { id: p.id, chargedCents };
  });
  return totalCents > 1000000000 ? { ok: false, code: "LIMIT_EXCEEDED" } : { ok: true, value: { passages: result, totalCents } };
}
