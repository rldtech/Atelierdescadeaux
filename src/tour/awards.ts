import type { AwardEntry, AwardReport, AwardsError, TourResult } from "./types";

const integer = (value: unknown, min: number, max: number): value is number =>
  Number.isSafeInteger(value) && (value as number) >= min && (value as number) <= max;
const id = (value: unknown): value is string =>
  typeof value === "string" && value.length > 0 && value.trim() === value;
const compare = (a: string, b: string): number => a < b ? -1 : a > b ? 1 : 0;

export function rankAwards(entries: AwardEntry[], winnerCount: number): TourResult<AwardReport, AwardsError> {
  if (!Array.isArray(entries) || !integer(winnerCount, 0, 1000)) return { ok: false, code: "INVALID_INPUT" };
  const input = Array.from(entries);
  if (!input.every(e => e !== null && typeof e === "object" && !Array.isArray(e) && id(e.id) &&
    integer(e.points, 0, 100_000) && integer(e.penalty, 0, 100_000) && typeof e.eligible === "boolean")) {
    return { ok: false, code: "INVALID_INPUT" };
  }
  if (new Set(input.map(e => e.id)).size !== input.length) return { ok: false, code: "DUPLICATE_ID" };
  const winners = input.filter(e => e.eligible)
    .map(e => ({ id: e.id, score: Math.max(0, e.points - e.penalty) }))
    .sort((a, b) => b.score - a.score || compare(a.id, b.id))
    .slice(0, winnerCount).map((entry, index) => ({ ...entry, rank: index + 1 }));
  return { ok: true, value: { winners, excluded: input.filter(e => !e.eligible).map(e => e.id) } };
}
