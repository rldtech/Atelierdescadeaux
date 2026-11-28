import type { BorderCrossing, BorderPermit, PermitPlan, PermitsError, TourResult } from "./types";

const id = (v: unknown): v is string => typeof v === "string" && v.length > 0 && v.trim() === v;
const integer = (v: unknown, min: number, max: number): v is number =>
  typeof v === "number" && Number.isSafeInteger(v) && v >= min && v <= max;
const object = (v: unknown): v is Record<string, unknown> => v !== null && typeof v === "object" && !Array.isArray(v);
const compare = (a: string, b: string): number => a < b ? -1 : a > b ? 1 : 0;

export function assignPermits(permits: BorderPermit[], crossings: BorderCrossing[]): TourResult<PermitPlan, PermitsError> {
  try {
    if (!Array.isArray(permits) || !Array.isArray(crossings)) return { ok: false, code: "INVALID_INPUT" };
    for (const p of permits) {
      if (!object(p) || !id(p.id) || !id(p.zone) || !integer(p.beginsDay, 0, 100000) ||
          !integer(p.endsDay, 0, 100000) || p.beginsDay > p.endsDay || !integer(p.entries, 0, 1000))
        return { ok: false, code: "INVALID_INPUT" };
    }
    for (const c of crossings) {
      if (!object(c) || !id(c.id) || !id(c.zone) || !integer(c.day, 0, 100000))
        return { ok: false, code: "INVALID_INPUT" };
    }
    if (new Set(permits.map(p => p.id)).size !== permits.length ||
        new Set(crossings.map(c => c.id)).size !== crossings.length)
      return { ok: false, code: "DUPLICATE_ID" };
    const remaining = permits.map(p => ({ permitId: p.id, entries: p.entries }));
    const ordered = permits.map((p, index) => ({ p, index }))
      .sort((a, b) => a.p.endsDay - b.p.endsDay || compare(a.p.id, b.p.id));
    const result: PermitPlan = { crossings: [], rejected: [], remaining };
    for (const c of crossings) {
      const selected = ordered.find(({ p, index }) => p.zone === c.zone && p.beginsDay <= c.day &&
        c.day <= p.endsDay && remaining[index]!.entries > 0);
      if (selected) {
        remaining[selected.index]!.entries--;
        result.crossings.push({ crossingId: c.id, permitId: selected.p.id });
      } else result.rejected.push(c.id);
    }
    return { ok: true, value: result };
  } catch {
    return { ok: false, code: "INVALID_INPUT" };
  }
}
