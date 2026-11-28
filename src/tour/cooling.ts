import type { TemperatureSample, CoolingReport, CoolingError, TourResult } from "./types";

const id = (v: unknown): v is string => typeof v === "string" && v.length > 0 && v.trim() === v;
const int = (v: unknown, min: number, max: number): v is number => Number.isSafeInteger(v) && (v as number) >= min && (v as number) <= max;
const cmp = (a: string, b: string) => a < b ? -1 : a > b ? 1 : 0;

export function monitorCooling(samples: TemperatureSample[], minC: number, maxC: number, alertAfter: number): TourResult<CoolingReport, CoolingError> {
  if (!int(minC, -80, 60) || !int(maxC, -80, 60) || minC > maxC || !int(alertAfter, 1, 1000) || !Array.isArray(samples) || !Array.from(samples).every(s => s !== null && typeof s === "object" && id(s.id) && int(s.minute, 0, 100000) && int(s.temperatureC, -80, 60))) return { ok: false, code: "INVALID_INPUT" };
  if (new Set(samples.map(s => s.id)).size !== samples.length) return { ok: false, code: "DUPLICATE_ID" };
  let consecutive = 0, firstAlertId: string | null = null;
  const result = [...samples].sort((a, b) => a.minute - b.minute || cmp(a.id, b.id)).map(s => {
    const outside = s.temperatureC < minC || s.temperatureC > maxC;
    consecutive = outside ? consecutive + 1 : 0;
    const alert = consecutive >= alertAfter;
    if (alert && firstAlertId === null) firstAlertId = s.id;
    return { id: s.id, outside, consecutive, alert };
  });
  return { ok: true, value: { samples: result, firstAlertId } };
}
