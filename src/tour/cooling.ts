import type { CoolingError, CoolingReport, TemperatureSample, TourResult } from "./types";

const integerIn = (value: unknown, min: number, max: number): value is number =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= min && value <= max;
const validId = (value: unknown): value is string =>
  typeof value === "string" && value.length > 0 && value.trim() === value;

export function monitorCooling(
  samples: TemperatureSample[], minC: number, maxC: number, alertAfter: number,
): TourResult<CoolingReport, CoolingError> {
  if (!Array.isArray(samples) || !integerIn(minC, -80, 60) ||
    !integerIn(maxC, -80, 60) || minC > maxC || !integerIn(alertAfter, 1, 1000)) {
    return { ok: false, code: "INVALID_INPUT" };
  }
  for (const sample of samples) {
    if (!sample || typeof sample !== "object" || Array.isArray(sample) || !validId(sample.id) ||
      !integerIn(sample.minute, 0, 100_000) || !integerIn(sample.temperatureC, -80, 60)) {
      return { ok: false, code: "INVALID_INPUT" };
    }
  }
  const ids = new Set<string>();
  for (const sample of samples) {
    if (ids.has(sample.id)) return { ok: false, code: "DUPLICATE_ID" };
    ids.add(sample.id);
  }
  const ordered = [...samples].sort((a, b) =>
    a.minute - b.minute || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  let consecutive = 0;
  let firstAlertId: string | null = null;
  const lines: CoolingReport["samples"] = [];
  for (const sample of ordered) {
    const outside = sample.temperatureC < minC || sample.temperatureC > maxC;
    consecutive = outside ? consecutive + 1 : 0;
    const alert = consecutive >= alertAfter;
    if (alert && firstAlertId === null) firstAlertId = sample.id;
    lines.push({ id: sample.id, outside, consecutive, alert });
  }
  return { ok: true, value: { samples: lines, firstAlertId } };
}
