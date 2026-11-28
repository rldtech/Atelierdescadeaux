import type { TemperatureSample, CoolingReport, CoolingError, TourResult } from "./types";

const integer = (n: unknown, min: number, max: number): n is number =>
  Number.isSafeInteger(n) && (n as number) >= min && (n as number) <= max;
const id = (s: unknown): s is string => typeof s === "string" && s.length > 0 && s.trim() === s;
const cmp = (a: string, b: string) => a < b ? -1 : a > b ? 1 : 0;

export function monitorCooling(samples: TemperatureSample[], minC: number, maxC: number, alertAfter: number): TourResult<CoolingReport, CoolingError> {
  if (!Array.isArray(samples) || !integer(minC, -80, 60) || !integer(maxC, -80, 60) ||
    minC > maxC || !integer(alertAfter, 1, 1000)) return { ok: false, code: "INVALID_INPUT" };
  for (const sample of samples) {
    if (!sample || typeof sample !== "object" || Array.isArray(sample) || !id(sample.id) ||
      !integer(sample.minute, 0, 100_000) || !integer(sample.temperatureC, -80, 60)) return { ok: false, code: "INVALID_INPUT" };
  }
  if (new Set(samples.map(s => s.id)).size !== samples.length) return { ok: false, code: "DUPLICATE_ID" };
  let consecutive = 0;
  let firstAlertId: string | null = null;
  const lines = [...samples].sort((a, b) => a.minute - b.minute || cmp(a.id, b.id)).map(sample => {
    const outside = sample.temperatureC < minC || sample.temperatureC > maxC;
    consecutive = outside ? consecutive + 1 : 0;
    const alert = consecutive >= alertAfter;
    if (alert && firstAlertId === null) firstAlertId = sample.id;
    return { id: sample.id, outside, consecutive, alert };
  });
  return { ok: true, value: { samples: lines, firstAlertId } };
}
