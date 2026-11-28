import type { AwardEntry, AwardReport, AwardsError, TourResult } from "./types";
const id = (v: unknown): v is string => typeof v === "string" && v.length > 0 && v.trim() === v;
const num = (v: unknown, min: number, max: number): v is number => typeof v === "number" && Number.isSafeInteger(v) && v >= min && v <= max;
const cmp = (a: string, b: string) => a < b ? -1 : a > b ? 1 : 0;
export function rankAwards(entries: AwardEntry[], winnerCount: number): TourResult<AwardReport, AwardsError> {
  if (!Array.isArray(entries) || !num(winnerCount, 0, 1000) || !Array.from(entries).every(e => e != null && typeof e === "object" && !Array.isArray(e) && id(e.id) && num(e.points, 0, 100000) && num(e.penalty, 0, 100000) && typeof e.eligible === "boolean")) return { ok: false, code: "INVALID_INPUT" };
  if (new Set(entries.map(e => e.id)).size !== entries.length) return { ok: false, code: "DUPLICATE_ID" };
  const winners = entries.filter(e => e.eligible).map(e => ({ id: e.id, score: Math.max(0, e.points - e.penalty) })).sort((a, b) => b.score - a.score || cmp(a.id, b.id)).slice(0, winnerCount).map((e, index) => ({ ...e, rank: index + 1 }));
  return { ok: true, value: { winners, excluded: entries.filter(e => !e.eligible).map(e => e.id) } };
}
