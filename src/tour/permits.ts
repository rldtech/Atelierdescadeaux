import type { BorderPermit, BorderCrossing, PermitPlan, PermitsError, TourResult } from "./types";

const integer = (n: unknown, min: number, max: number): n is number =>
  Number.isSafeInteger(n) && (n as number) >= min && (n as number) <= max;
const id = (s: unknown): s is string => typeof s === "string" && s.length > 0 && s.trim() === s;
const cmp = (a: string, b: string) => a < b ? -1 : a > b ? 1 : 0;

export function assignPermits(permits: BorderPermit[], crossings: BorderCrossing[]): TourResult<PermitPlan, PermitsError> {
  if (!Array.isArray(permits) || !Array.isArray(crossings)) return { ok: false, code: "INVALID_INPUT" };
  for (const p of permits) {
    if (!p || typeof p !== "object" || Array.isArray(p) || !id(p.id) || !id(p.zone) ||
      !integer(p.beginsDay, 0, 100_000) || !integer(p.endsDay, 0, 100_000) ||
      p.beginsDay > p.endsDay || !integer(p.entries, 0, 1000)) return { ok: false, code: "INVALID_INPUT" };
  }
  for (const c of crossings) {
    if (!c || typeof c !== "object" || Array.isArray(c) || !id(c.id) || !id(c.zone) || !integer(c.day, 0, 100_000)) return { ok: false, code: "INVALID_INPUT" };
  }
  if (new Set(permits.map(p => p.id)).size !== permits.length || new Set(crossings.map(c => c.id)).size !== crossings.length) return { ok: false, code: "DUPLICATE_ID" };
  const stock = permits.map(p => ({ ...p }));
  const ordered = [...stock].sort((a, b) => a.endsDay - b.endsDay || cmp(a.id, b.id));
  const assigned: PermitPlan["crossings"] = [];
  const rejected: string[] = [];
  for (const c of crossings) {
    const p = ordered.find(p => p.zone === c.zone && p.beginsDay <= c.day && c.day <= p.endsDay && p.entries > 0);
    if (!p) rejected.push(c.id);
    else { p.entries--; assigned.push({ crossingId: c.id, permitId: p.id }); }
  }
  return { ok: true, value: { crossings: assigned, rejected, remaining: stock.map(p => ({ permitId: p.id, entries: p.entries })) } };
}
