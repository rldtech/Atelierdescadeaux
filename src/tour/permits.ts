import type {
  BorderCrossing,
  BorderPermit,
  PermitPlan,
  PermitsError,
  TourResult,
} from "./types";

const isIdentifier = (value: unknown): value is string =>
  typeof value === "string" && value.length > 0 && value.trim() === value;

const isIntegerInRange = (value: unknown, min: number, max: number): value is number =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= min && value <= max;

export function assignPermits(
  permits: BorderPermit[],
  crossings: BorderCrossing[],
): TourResult<PermitPlan, PermitsError> {
  if (!Array.isArray(permits) || !Array.isArray(crossings)) {
    return { ok: false, code: "INVALID_INPUT" };
  }
  for (const permit of permits) {
    if (
      permit === null || typeof permit !== "object" || Array.isArray(permit) ||
      !isIdentifier(permit.id) || !isIdentifier(permit.zone) ||
      !isIntegerInRange(permit.beginsDay, 0, 100_000) ||
      !isIntegerInRange(permit.endsDay, 0, 100_000) ||
      permit.beginsDay > permit.endsDay ||
      !isIntegerInRange(permit.entries, 0, 1_000)
    ) return { ok: false, code: "INVALID_INPUT" };
  }
  for (const crossing of crossings) {
    if (
      crossing === null || typeof crossing !== "object" || Array.isArray(crossing) ||
      !isIdentifier(crossing.id) || !isIdentifier(crossing.zone) ||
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

  const available = permits.map((permit) => ({ permit, entries: permit.entries }));
  const assigned: PermitPlan["crossings"] = [];
  const rejected: string[] = [];
  for (const crossing of crossings) {
    let best: (typeof available)[number] | undefined;
    for (const candidate of available) {
      const permit = candidate.permit;
      if (
        candidate.entries === 0 || permit.zone !== crossing.zone ||
        crossing.day < permit.beginsDay || crossing.day > permit.endsDay
      ) continue;
      if (
        !best || permit.endsDay < best.permit.endsDay ||
        (permit.endsDay === best.permit.endsDay && permit.id < best.permit.id)
      ) best = candidate;
    }
    if (best) {
      best.entries--;
      assigned.push({ crossingId: crossing.id, permitId: best.permit.id });
    } else {
      rejected.push(crossing.id);
    }
  }
  return {
    ok: true,
    value: {
      crossings: assigned,
      rejected,
      remaining: available.map(({ permit, entries }) => ({ permitId: permit.id, entries })),
    },
  };
}
