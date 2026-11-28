import type { BorderCrossing, BorderPermit, PermitPlan, PermitsError, TourResult } from "./types";

const isId = (value: unknown): value is string =>
  typeof value === "string" && value.length > 0 && value.trim() === value;

const isIntegerInRange = (value: unknown, min: number, max: number): value is number =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= min && value <= max;

export function assignPermits(
  permits: BorderPermit[], crossings: BorderCrossing[],
): TourResult<PermitPlan, PermitsError> {
  if (!Array.isArray(permits) || !Array.isArray(crossings)) {
    return { ok: false, code: "INVALID_INPUT" };
  }

  for (const permit of permits) {
    if (
      permit === null || typeof permit !== "object" || Array.isArray(permit) ||
      !isId(permit.id) || !isId(permit.zone) ||
      !isIntegerInRange(permit.beginsDay, 0, 100_000) ||
      !isIntegerInRange(permit.endsDay, 0, 100_000) ||
      permit.beginsDay > permit.endsDay ||
      !isIntegerInRange(permit.entries, 0, 1_000)
    ) return { ok: false, code: "INVALID_INPUT" };
  }
  for (const crossing of crossings) {
    if (
      crossing === null || typeof crossing !== "object" || Array.isArray(crossing) ||
      !isId(crossing.id) || !isId(crossing.zone) ||
      !isIntegerInRange(crossing.day, 0, 100_000)
    ) return { ok: false, code: "INVALID_INPUT" };
  }

  for (const items of [permits, crossings]) {
    const ids = new Set<string>();
    for (const item of items) {
      if (ids.has(item.id)) return { ok: false, code: "DUPLICATE_ID" };
      ids.add(item.id);
    }
  }

  const states = permits.map((permit) => ({
    permit,
    remaining: { permitId: permit.id, entries: permit.entries },
  }));
  const remaining = states.map((state) => state.remaining);
  const assigned: PermitPlan["crossings"] = [];
  const rejected: string[] = [];
  for (const crossing of crossings) {
    let best: (typeof states)[number] | undefined;
    for (const state of states) {
      const { permit } = state;
      if (
        state.remaining.entries === 0 || permit.zone !== crossing.zone ||
        crossing.day < permit.beginsDay || crossing.day > permit.endsDay
      ) continue;
      if (
        best === undefined || permit.endsDay < best.permit.endsDay ||
        (permit.endsDay === best.permit.endsDay && permit.id < best.permit.id)
      ) best = state;
    }
    if (best === undefined) {
      rejected.push(crossing.id);
    } else {
      best.remaining.entries--;
      assigned.push({ crossingId: crossing.id, permitId: best.permit.id });
    }
  }
  return { ok: true, value: { crossings: assigned, rejected, remaining } };
}
