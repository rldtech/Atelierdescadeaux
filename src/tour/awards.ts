import type { AwardEntry, AwardReport, AwardsError, TourResult } from "./types";

const integer = (n: unknown, min: number, max: number): n is number =>
  typeof n === "number" && Number.isSafeInteger(n) && n >= min && n <= max;
const id = (v: unknown): v is string => typeof v === "string" && v.length > 0 && v.trim() === v;
const compare = (a: string, b: string): number => a < b ? -1 : a > b ? 1 : 0;

export function rankAwards(entries: AwardEntry[], winnerCount: number): TourResult<AwardReport, AwardsError> {
  if (!Array.isArray(entries) || !integer(winnerCount, 0, 1000)) return { ok: false, code: "INVALID_INPUT" };
  for (const e of entries) {
    if (!e || typeof e !== "object" || !id(e.id) || !integer(e.points, 0, 100000) ||
      !integer(e.penalty, 0, 100000) || typeof e.eligible !== "boolean") return { ok: false, code: "INVALID_INPUT" };
  }
  if (new Set(entries.map(e => e.id)).size !== entries.length) return { ok: false, code: "DUPLICATE_ID" };
  const excluded = entries.filter(e => !e.eligible).map(e => e.id);
  const winners = entries.filter(e => e.eligible).map(e => ({ id: e.id, score: Math.max(0, e.points - e.penalty) }))
    .sort((a, b) => b.score - a.score || compare(a.id, b.id))
    .slice(0, winnerCount).map((e, i) => ({ ...e, rank: i + 1 }));
  return { ok: true, value: { winners, excluded } };
}
