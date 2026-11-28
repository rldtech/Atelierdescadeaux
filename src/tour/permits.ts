import type { BorderPermit, BorderCrossing, PermitPlan, PermitsError, TourResult } from "./types";

const id = (v: unknown): v is string => typeof v === "string" && v.length > 0 && v.trim() === v;
const int = (v: unknown, min: number, max: number): v is number => Number.isSafeInteger(v) && (v as number) >= min && (v as number) <= max;
const cmp = (a: string, b: string) => a < b ? -1 : a > b ? 1 : 0;

export function assignPermits(permits: BorderPermit[], crossings: BorderCrossing[]): TourResult<PermitPlan, PermitsError> {
  if (!Array.isArray(permits) || !Array.isArray(crossings) || !Array.from(permits).every(p => p !== null && typeof p === "object" && id(p.id) && id(p.zone) && int(p.beginsDay, 0, 100000) && int(p.endsDay, 0, 100000) && p.beginsDay <= p.endsDay && int(p.entries, 0, 1000)) || !Array.from(crossings).every(c => c !== null && typeof c === "object" && id(c.id) && id(c.zone) && int(c.day, 0, 100000))) return { ok: false, code: "INVALID_INPUT" };
  if (new Set(permits.map(p => p.id)).size !== permits.length || new Set(crossings.map(c => c.id)).size !== crossings.length) return { ok: false, code: "DUPLICATE_ID" };
  const state = permits.map(p => ({ ...p })), sorted = [...state].sort((a, b) => a.endsDay - b.endsDay || cmp(a.id, b.id));
  const assigned: PermitPlan["crossings"] = [], rejected: string[] = [];
  for (const c of crossings) {
    const permit = sorted.find(p => p.zone === c.zone && p.beginsDay <= c.day && c.day <= p.endsDay && p.entries > 0);
    if (!permit) rejected.push(c.id);
    else { permit.entries--; assigned.push({ crossingId: c.id, permitId: permit.id }); }
  }
  return { ok: true, value: { crossings: assigned, rejected, remaining: state.map(p => ({ permitId: p.id, entries: p.entries })) } };
}
