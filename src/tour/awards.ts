import type { AwardEntry, AwardReport, AwardsError, TourResult } from "./types";
const integer = (n: unknown, min: number, max: number) => typeof n === "number" && Number.isSafeInteger(n) && n >= min && n <= max;
const id = (s: unknown) => typeof s === "string" && s.length > 0 && s.trim() === s;
const cmp = (a: string, b: string) => a < b ? -1 : a > b ? 1 : 0;
export function rankAwards(entries: AwardEntry[], winnerCount: number): TourResult<AwardReport, AwardsError> {
  if (!integer(winnerCount, 0, 1000) || !Array.isArray(entries) || !Array.from(entries).every(e => e !== null && typeof e === "object" && !Array.isArray(e) && id(e.id) && integer(e.points, 0, 100000) && integer(e.penalty, 0, 100000) && typeof e.eligible === "boolean")) return { ok: false, code: "INVALID_INPUT" };
  if (new Set(entries.map(e => e.id)).size !== entries.length) return { ok: false, code: "DUPLICATE_ID" };
  const winners = entries.filter(e => e.eligible).map(e => ({ id: e.id, score: Math.max(0, e.points - e.penalty) })).sort((a, b) => b.score - a.score || cmp(a.id, b.id)).slice(0, winnerCount).map((e, i) => ({ ...e, rank: i + 1 }));
  return { ok: true, value: { winners, excluded: entries.filter(e => !e.eligible).map(e => e.id) } };
}
