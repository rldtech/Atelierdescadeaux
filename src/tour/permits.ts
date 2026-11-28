import type { BorderPermit, BorderCrossing, PermitPlan, PermitsError, TourResult } from "./types";
const integer = (n: unknown, min: number, max: number) => typeof n === "number" && Number.isSafeInteger(n) && n >= min && n <= max;
const id = (s: unknown) => typeof s === "string" && s.length > 0 && s.trim() === s;
const cmp = (a: string, b: string) => a < b ? -1 : a > b ? 1 : 0;
export function assignPermits(permits: BorderPermit[], crossings: BorderCrossing[]): TourResult<PermitPlan, PermitsError> {
  if (!Array.isArray(permits) || !Array.isArray(crossings) || !Array.from(permits).every(p => p !== null && typeof p === "object" && !Array.isArray(p) && id(p.id) && id(p.zone) && integer(p.beginsDay, 0, 100000) && integer(p.endsDay, 0, 100000) && p.beginsDay <= p.endsDay && integer(p.entries, 0, 1000)) || !Array.from(crossings).every(c => c !== null && typeof c === "object" && !Array.isArray(c) && id(c.id) && id(c.zone) && integer(c.day, 0, 100000))) return { ok: false, code: "INVALID_INPUT" };
  if (new Set(permits.map(p => p.id)).size !== permits.length || new Set(crossings.map(c => c.id)).size !== crossings.length) return { ok: false, code: "DUPLICATE_ID" };
  const state = permits.map(p => ({ ...p }));
  const sorted = [...state].sort((a, b) => a.endsDay - b.endsDay || cmp(a.id, b.id));
  const result: PermitPlan["crossings"] = [], rejected: string[] = [];
  for (const crossing of crossings) {
    const permit = sorted.find(p => p.zone === crossing.zone && p.beginsDay <= crossing.day && p.endsDay >= crossing.day && p.entries > 0);
    if (!permit) rejected.push(crossing.id);
    else { permit.entries--; result.push({ crossingId: crossing.id, permitId: permit.id }); }
  }
  return { ok: true, value: { crossings: result, rejected, remaining: state.map(p => ({ permitId: p.id, entries: p.entries })) } };
}
