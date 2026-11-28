import type { BorderPermit, BorderCrossing, PermitPlan, PermitsError, TourResult } from "./types";

const id = (v: unknown): v is string => typeof v === "string" && v.length > 0 && v.trim() === v;
const integer = (v: unknown, min: number, max: number): v is number =>
  typeof v === "number" && Number.isSafeInteger(v) && v >= min && v <= max;

export function assignPermits(permits: BorderPermit[], crossings: BorderCrossing[]): TourResult<PermitPlan, PermitsError> {
  if (!Array.isArray(permits) || !Array.isArray(crossings)) return { ok: false, code: "INVALID_INPUT" };
  for (const p of permits) {
    if (!p || typeof p !== "object" || !id(p.id) || !id(p.zone) ||
      !integer(p.beginsDay, 0, 100000) || !integer(p.endsDay, 0, 100000) ||
      p.beginsDay > p.endsDay || !integer(p.entries, 0, 1000)) return { ok: false, code: "INVALID_INPUT" };
  }
  for (const c of crossings) {
    if (!c || typeof c !== "object" || !id(c.id) || !id(c.zone) || !integer(c.day, 0, 100000)) {
      return { ok: false, code: "INVALID_INPUT" };
    }
  }
  if (new Set(permits.map(p => p.id)).size !== permits.length ||
    new Set(crossings.map(c => c.id)).size !== crossings.length) return { ok: false, code: "DUPLICATE_ID" };
  const remaining = permits.map(p => ({ permitId: p.id, entries: p.entries }));
  const candidates = permits.map((p, index) => ({ p, index }))
    .sort((a, b) => a.p.endsDay - b.p.endsDay || (a.p.id < b.p.id ? -1 : a.p.id > b.p.id ? 1 : 0));
  const assigned: PermitPlan["crossings"] = [];
  const rejected: string[] = [];
  for (const c of crossings) {
    const match = candidates.find(({ p, index }) => p.zone === c.zone && p.beginsDay <= c.day &&
      c.day <= p.endsDay && remaining[index]!.entries > 0);
    if (match) {
      remaining[match.index]!.entries--;
      assigned.push({ crossingId: c.id, permitId: match.p.id });
    } else rejected.push(c.id);
  }
  return { ok: true, value: { crossings: assigned, rejected, remaining } };
}
