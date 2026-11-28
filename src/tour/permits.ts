import type { BorderCrossing, BorderPermit, PermitPlan, PermitsError, TourResult } from "./types";

const integer = (value: unknown, min: number, max: number): value is number =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= min && value <= max;
const identifier = (value: unknown): value is string =>
  typeof value === "string" && value.length > 0 && value.trim() === value;

export function assignPermits(permits: BorderPermit[], crossings: BorderCrossing[]): TourResult<PermitPlan, PermitsError> {
  if (!Array.isArray(permits) || !Array.isArray(crossings)) return { ok: false, code: "INVALID_INPUT" };
  for (const permit of permits) {
    if (!permit || typeof permit !== "object" || Array.isArray(permit) || !identifier(permit.id) ||
      !identifier(permit.zone) || !integer(permit.beginsDay, 0, 100_000) ||
      !integer(permit.endsDay, 0, 100_000) || permit.beginsDay > permit.endsDay ||
      !integer(permit.entries, 0, 1000)) return { ok: false, code: "INVALID_INPUT" };
  }
  for (const crossing of crossings) {
    if (!crossing || typeof crossing !== "object" || Array.isArray(crossing) || !identifier(crossing.id) ||
      !identifier(crossing.zone) || !integer(crossing.day, 0, 100_000)) return { ok: false, code: "INVALID_INPUT" };
  }
  if (new Set(permits.map((permit) => permit.id)).size !== permits.length ||
    new Set(crossings.map((crossing) => crossing.id)).size !== crossings.length) return { ok: false, code: "DUPLICATE_ID" };
  const remaining = permits.map((permit) => ({ permitId: permit.id, entries: permit.entries }));
  const result: PermitPlan = { crossings: [], rejected: [], remaining };
  for (const crossing of crossings) {
    let best = -1;
    for (let i = 0; i < permits.length; i++) {
      const permit = permits[i]!;
      if (permit.zone !== crossing.zone || crossing.day < permit.beginsDay ||
        crossing.day > permit.endsDay || remaining[i]!.entries === 0) continue;
      if (best === -1 || permit.endsDay < permits[best]!.endsDay ||
        (permit.endsDay === permits[best]!.endsDay && permit.id < permits[best]!.id)) best = i;
    }
    if (best === -1) result.rejected.push(crossing.id);
    else {
      remaining[best]!.entries--;
      result.crossings.push({ crossingId: crossing.id, permitId: permits[best]!.id });
    }
  }
  return { ok: true, value: result };
}
