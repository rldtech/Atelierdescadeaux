import type { TollError, TollPassage, TollReport, TourResult } from "./types";

const id = (v: unknown): v is string => typeof v === "string" && v.length > 0 && v.trim() === v;
const integer = (v: unknown, min: number, max: number): v is number =>
  typeof v === "number" && Number.isSafeInteger(v) && v >= min && v <= max;

export function calculateTolls(passages: TollPassage[], dailyCapCents: number): TourResult<TollReport, TollError> {
  if (!Array.isArray(passages) || !integer(dailyCapCents, 0, 1000000)) return { ok: false, code: "INVALID_INPUT" };
  for (const passage of passages) {
    if (!passage || typeof passage !== "object" || !id(passage.id) || !integer(passage.day, 0, 100000) ||
      !integer(passage.amountCents, 0, 1000000) || typeof passage.exempt !== "boolean") {
      return { ok: false, code: "INVALID_INPUT" };
    }
  }
  if (new Set(passages.map(p => p.id)).size !== passages.length) return { ok: false, code: "DUPLICATE_ID" };
  const spent = new Map<number, number>();
  const lines: TollReport["passages"] = [];
  let totalCents = 0;
  for (const passage of passages) {
    const daySpent = spent.get(passage.day) ?? 0;
    const chargedCents = passage.exempt ? 0 : Math.min(passage.amountCents, dailyCapCents - daySpent);
    spent.set(passage.day, daySpent + chargedCents);
    lines.push({ id: passage.id, chargedCents });
    totalCents += chargedCents;
    if (totalCents > 1000000000) return { ok: false, code: "LIMIT_EXCEEDED" };
  }
  return { ok: true, value: { passages: lines, totalCents } };
}
