import type { BorderCrossing, BorderPermit, PermitPlan, PermitsError, TourResult } from "./types";

const integerIn = (value: unknown, min: number, max: number): value is number =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= min && value <= max;
const validId = (value: unknown): value is string =>
  typeof value === "string" && value.length > 0 && value.trim() === value;
const hasDuplicates = (items: { id: string }[]): boolean =>
  new Set(items.map((item) => item.id)).size !== items.length;

export function assignPermits(
  permits: BorderPermit[], crossings: BorderCrossing[],
): TourResult<PermitPlan, PermitsError> {
  if (!Array.isArray(permits) || !Array.isArray(crossings)) {
    return { ok: false, code: "INVALID_INPUT" };
  }
  for (const permit of permits) {
    if (
      permit === null || typeof permit !== "object" || !validId(permit.id) || !validId(permit.zone) ||
      !integerIn(permit.beginsDay, 0, 100_000) || !integerIn(permit.endsDay, 0, 100_000) ||
      permit.beginsDay > permit.endsDay || !integerIn(permit.entries, 0, 1000)
    ) return { ok: false, code: "INVALID_INPUT" };
  }
  for (const crossing of crossings) {
    if (
      crossing === null || typeof crossing !== "object" || !validId(crossing.id) ||
      !validId(crossing.zone) || !integerIn(crossing.day, 0, 100_000)
    ) return { ok: false, code: "INVALID_INPUT" };
  }
  if (hasDuplicates(permits) || hasDuplicates(crossings)) return { ok: false, code: "DUPLICATE_ID" };

  const available = permits.map(({ id, zone, beginsDay, endsDay, entries }) =>
    ({ id, zone, beginsDay, endsDay, entries }));
  const assignments: PermitPlan["crossings"] = [];
  const rejected: string[] = [];
  for (const crossing of crossings) {
    let best: BorderPermit | undefined;
    for (const permit of available) {
      if (permit.zone !== crossing.zone || permit.entries === 0 ||
          crossing.day < permit.beginsDay || crossing.day > permit.endsDay) continue;
      if (best === undefined || permit.endsDay < best.endsDay ||
          (permit.endsDay === best.endsDay && permit.id < best.id)) best = permit;
    }
    if (best === undefined) rejected.push(crossing.id);
    else {
      best.entries--;
      assignments.push({ crossingId: crossing.id, permitId: best.id });
    }
  }
  return {
    ok: true,
    value: { crossings: assignments, rejected, remaining: available.map(({ id, entries }) => ({ permitId: id, entries })) },
  };
}
