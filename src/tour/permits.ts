import type { BorderCrossing, BorderPermit, PermitPlan, PermitsError, TourResult } from "./types";

const isId = (value: unknown): value is string =>
  typeof value === "string" && value.length > 0 && value.trim() === value;
const inRange = (value: unknown, min: number, max: number): value is number =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= min && value <= max;
const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const compare = (a: string, b: string): number => a < b ? -1 : a > b ? 1 : 0;

export function assignPermits(
  permits: BorderPermit[], crossings: BorderCrossing[],
): TourResult<PermitPlan, PermitsError> {
  if (!Array.isArray(permits) || !Array.isArray(crossings)) return { ok: false, code: "INVALID_INPUT" };
  for (const permit of permits) {
    if (!isRecord(permit) || !isId(permit.id) || !isId(permit.zone) ||
        !inRange(permit.beginsDay, 0, 100000) || !inRange(permit.endsDay, 0, 100000) ||
        permit.beginsDay > permit.endsDay || !inRange(permit.entries, 0, 1000)) {
      return { ok: false, code: "INVALID_INPUT" };
    }
  }
  for (const crossing of crossings) {
    if (!isRecord(crossing) || !isId(crossing.id) || !isId(crossing.zone) ||
        !inRange(crossing.day, 0, 100000)) return { ok: false, code: "INVALID_INPUT" };
  }
  if (new Set(permits.map(p => p.id)).size !== permits.length ||
      new Set(crossings.map(c => c.id)).size !== crossings.length) {
    return { ok: false, code: "DUPLICATE_ID" };
  }

  const remaining = permits.map(p => ({ permitId: p.id, entries: p.entries }));
  const candidates = permits.map((permit, index) => ({ permit, index }))
    .sort((a, b) => a.permit.endsDay - b.permit.endsDay || compare(a.permit.id, b.permit.id));
  const assigned: PermitPlan["crossings"] = [];
  const rejected: string[] = [];
  for (const crossing of crossings) {
    const candidate = candidates.find(({ permit, index }) =>
      permit.zone === crossing.zone && permit.beginsDay <= crossing.day &&
      crossing.day <= permit.endsDay && remaining[index]!.entries > 0);
    if (candidate) {
      remaining[candidate.index]!.entries--;
      assigned.push({ crossingId: crossing.id, permitId: candidate.permit.id });
    } else {
      rejected.push(crossing.id);
    }
  }
  return { ok: true, value: { crossings: assigned, rejected, remaining } };
}
