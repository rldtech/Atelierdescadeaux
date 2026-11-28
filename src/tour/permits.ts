import type { BorderCrossing, BorderPermit, PermitPlan, PermitsError, TourResult } from "./types";

const isId = (value: unknown): value is string =>
  typeof value === "string" && value.length > 0 && value.trim() === value;
const isInteger = (value: unknown, min: number, max: number): value is number =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= min && value <= max;

export function assignPermits(
  permits: BorderPermit[], crossings: BorderCrossing[],
): TourResult<PermitPlan, PermitsError> {
  if (!Array.isArray(permits) || !Array.isArray(crossings)) {
    return { ok: false, code: "INVALID_INPUT" };
  }
  for (const permit of permits) {
    if (
      !permit || typeof permit !== "object" || Array.isArray(permit) ||
      !isId(permit.id) || !isId(permit.zone) ||
      !isInteger(permit.beginsDay, 0, 100_000) || !isInteger(permit.endsDay, 0, 100_000) ||
      permit.beginsDay > permit.endsDay || !isInteger(permit.entries, 0, 1000)
    ) return { ok: false, code: "INVALID_INPUT" };
  }
  for (const crossing of crossings) {
    if (
      !crossing || typeof crossing !== "object" || Array.isArray(crossing) ||
      !isId(crossing.id) || !isId(crossing.zone) || !isInteger(crossing.day, 0, 100_000)
    ) return { ok: false, code: "INVALID_INPUT" };
  }
  if (
    new Set(permits.map((permit) => permit.id)).size !== permits.length ||
    new Set(crossings.map((crossing) => crossing.id)).size !== crossings.length
  ) return { ok: false, code: "DUPLICATE_ID" };

  const available = permits.map((permit) => ({ ...permit, remaining: permit.entries }));
  const assigned: PermitPlan["crossings"] = [];
  const rejected: string[] = [];
  for (const crossing of crossings) {
    let best: typeof available[number] | undefined;
    for (const permit of available) {
      if (permit.zone !== crossing.zone || crossing.day < permit.beginsDay ||
          crossing.day > permit.endsDay || permit.remaining === 0) continue;
      if (!best || permit.endsDay < best.endsDay ||
          (permit.endsDay === best.endsDay && permit.id < best.id)) best = permit;
    }
    if (best) {
      best.remaining--;
      assigned.push({ crossingId: crossing.id, permitId: best.id });
    } else {
      rejected.push(crossing.id);
    }
  }
  return {
    ok: true,
    value: {
      crossings: assigned,
      rejected,
      remaining: available.map((permit) => ({ permitId: permit.id, entries: permit.remaining })),
    },
  };
}
