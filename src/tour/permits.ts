import type { BorderPermit, BorderCrossing, PermitPlan, PermitsError, TourResult } from "./types";
const id = (v: unknown): v is string => typeof v === "string" && v.length > 0 && v.trim() === v;
const num = (v: unknown, min: number, max: number): v is number => typeof v === "number" && Number.isSafeInteger(v) && v >= min && v <= max;
const cmp = (a: string, b: string) => a < b ? -1 : a > b ? 1 : 0;
export function assignPermits(permits: BorderPermit[], crossings: BorderCrossing[]): TourResult<PermitPlan, PermitsError> {
  if (!Array.isArray(permits) || !Array.isArray(crossings) || !Array.from(permits).every(p => p != null && typeof p === "object" && !Array.isArray(p) && id(p.id) && id(p.zone) && num(p.beginsDay, 0, 100000) && num(p.endsDay, 0, 100000) && p.beginsDay <= p.endsDay && num(p.entries, 0, 1000)) || !Array.from(crossings).every(c => c != null && typeof c === "object" && !Array.isArray(c) && id(c.id) && id(c.zone) && num(c.day, 0, 100000))) return { ok: false, code: "INVALID_INPUT" };
  if (new Set(permits.map(p => p.id)).size !== permits.length || new Set(crossings.map(c => c.id)).size !== crossings.length) return { ok: false, code: "DUPLICATE_ID" };
  const states = permits.map(p => ({ permit: p, entries: p.entries })), sorted = [...states].sort((a, b) => a.permit.endsDay - b.permit.endsDay || cmp(a.permit.id, b.permit.id));
  const assignments: PermitPlan["crossings"] = [], rejected: string[] = [];
  for (const c of crossings) {
    const state = sorted.find(s => s.entries > 0 && s.permit.zone === c.zone && s.permit.beginsDay <= c.day && c.day <= s.permit.endsDay);
    if (!state) rejected.push(c.id); else { state.entries--; assignments.push({ crossingId: c.id, permitId: state.permit.id }); }
  }
  return { ok: true, value: { crossings: assignments, rejected, remaining: states.map(s => ({ permitId: s.permit.id, entries: s.entries })) } };
}
