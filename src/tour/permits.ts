import type { BorderPermit, BorderCrossing, PermitPlan, PermitsError, TourResult } from "./types";

const integer = (n: unknown, min: number, max: number): n is number =>
  typeof n === "number" && Number.isSafeInteger(n) && n >= min && n <= max;
const id = (s: unknown): s is string => typeof s === "string" && s.length > 0 && s.trim() === s;
const compare = (a: string, b: string): number => a < b ? -1 : a > b ? 1 : 0;

export function assignPermits(permits: BorderPermit[], crossings: BorderCrossing[]): TourResult<PermitPlan, PermitsError> {
  if (!Array.isArray(permits) || !Array.isArray(crossings) ||
    !Array.from(permits).every(p => p !== null && typeof p === "object" && !Array.isArray(p) && id(p.id) && id(p.zone) &&
      integer(p.beginsDay, 0, 100000) && integer(p.endsDay, 0, 100000) && p.beginsDay <= p.endsDay && integer(p.entries, 0, 1000)) ||
    !Array.from(crossings).every(c => c !== null && typeof c === "object" && !Array.isArray(c) &&
      id(c.id) && id(c.zone) && integer(c.day, 0, 100000))) return { ok: false, code: "INVALID_INPUT" };
  if (new Set(permits.map(p => p.id)).size !== permits.length || new Set(crossings.map(c => c.id)).size !== crossings.length)
    return { ok: false, code: "DUPLICATE_ID" };
  const remaining = permits.map(p => ({ permitId: p.id, entries: p.entries }));
  const assigned: PermitPlan["crossings"] = [];
  const rejected: string[] = [];
  for (const crossing of crossings) {
    let best = -1;
    permits.forEach((p, i) => {
      if (p.zone === crossing.zone && p.beginsDay <= crossing.day && crossing.day <= p.endsDay && remaining[i]!.entries > 0 &&
        (best < 0 || p.endsDay < permits[best]!.endsDay || (p.endsDay === permits[best]!.endsDay && compare(p.id, permits[best]!.id) < 0))) best = i;
    });
    if (best < 0) rejected.push(crossing.id);
    else {
      remaining[best]!.entries--;
      assigned.push({ crossingId: crossing.id, permitId: permits[best]!.id });
    }
  }
  return { ok: true, value: { crossings: assigned, rejected, remaining } };
}
