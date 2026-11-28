import type { CoolingError, CoolingReport, TemperatureSample, TourResult } from "./types";

const id = (v: unknown): v is string => typeof v === "string" && v.length > 0 && v.trim() === v;
const integer = (v: unknown, min: number, max: number): v is number =>
  typeof v === "number" && Number.isSafeInteger(v) && v >= min && v <= max;

export function monitorCooling(samples: TemperatureSample[], minC: number, maxC: number, alertAfter: number): TourResult<CoolingReport, CoolingError> {
  if (!Array.isArray(samples) || !integer(minC, -80, 60) || !integer(maxC, -80, 60) ||
    minC > maxC || !integer(alertAfter, 1, 1000)) return { ok: false, code: "INVALID_INPUT" };
  for (const sample of samples) {
    if (!sample || typeof sample !== "object" || !id(sample.id) || !integer(sample.minute, 0, 100000) ||
      !integer(sample.temperatureC, -80, 60)) return { ok: false, code: "INVALID_INPUT" };
  }
  if (new Set(samples.map(sample => sample.id)).size !== samples.length) return { ok: false, code: "DUPLICATE_ID" };
  const sorted = [...samples].sort((a, b) => a.minute - b.minute || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  let consecutive = 0;
  let firstAlertId: string | null = null;
  const lines = sorted.map(sample => {
    const outside = sample.temperatureC < minC || sample.temperatureC > maxC;
    consecutive = outside ? consecutive + 1 : 0;
    const alert = consecutive >= alertAfter;
    if (alert && firstAlertId === null) firstAlertId = sample.id;
    return { id: sample.id, outside, consecutive, alert };
  });
  return { ok: true, value: { samples: lines, firstAlertId } };
}
