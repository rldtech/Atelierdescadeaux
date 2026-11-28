import type { AwardEntry, AwardReport, AwardsError, TourResult } from "./types";

const id = (v: unknown): v is string => typeof v === "string" && v.length > 0 && v.trim() === v;
const int = (v: unknown, min: number, max: number): v is number => Number.isSafeInteger(v) && (v as number) >= min && (v as number) <= max;
const cmp = (a: string, b: string) => a < b ? -1 : a > b ? 1 : 0;

export function rankAwards(entries: AwardEntry[], winnerCount: number): TourResult<AwardReport, AwardsError> {
  if (!int(winnerCount, 0, 1000) || !Array.isArray(entries) || !Array.from(entries).every(e => e !== null && typeof e === "object" && id(e.id) && int(e.points, 0, 100000) && int(e.penalty, 0, 100000) && typeof e.eligible === "boolean")) return { ok: false, code: "INVALID_INPUT" };
  if (new Set(entries.map(e => e.id)).size !== entries.length) return { ok: false, code: "DUPLICATE_ID" };
  const winners = entries.filter(e => e.eligible).map(e => ({ id: e.id, score: Math.max(0, e.points - e.penalty) })).sort((a, b) => b.score - a.score || cmp(a.id, b.id)).slice(0, winnerCount).map((e, i) => ({ ...e, rank: i + 1 }));
  return { ok: true, value: { winners, excluded: entries.filter(e => !e.eligible).map(e => e.id) } };
}
