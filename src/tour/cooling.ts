import type { TemperatureSample, CoolingReport, CoolingError, TourResult } from "./types";
const id = (v: unknown): v is string => typeof v === "string" && v.length > 0 && v.trim() === v;
const num = (v: unknown, min: number, max: number): v is number => typeof v === "number" && Number.isSafeInteger(v) && v >= min && v <= max;
const cmp = (a: string, b: string) => a < b ? -1 : a > b ? 1 : 0;
export function monitorCooling(samples: TemperatureSample[], minC: number, maxC: number, alertAfter: number): TourResult<CoolingReport, CoolingError> {
  if (!Array.isArray(samples) || !num(minC, -80, 60) || !num(maxC, -80, 60) || minC > maxC || !num(alertAfter, 1, 1000) || !Array.from(samples).every(s => s != null && typeof s === "object" && !Array.isArray(s) && id(s.id) && num(s.minute, 0, 100000) && num(s.temperatureC, -80, 60))) return { ok: false, code: "INVALID_INPUT" };
  if (new Set(samples.map(s => s.id)).size !== samples.length) return { ok: false, code: "DUPLICATE_ID" };
  let consecutive = 0, firstAlertId: string | null = null;
  const lines = [...samples].sort((a, b) => a.minute - b.minute || cmp(a.id, b.id)).map(s => {
    const outside = s.temperatureC < minC || s.temperatureC > maxC;
    consecutive = outside ? consecutive + 1 : 0;
    const alert = consecutive >= alertAfter;
    if (alert && firstAlertId === null) firstAlertId = s.id;
    return { id: s.id, outside, consecutive, alert };
  });
  return { ok: true, value: { samples: lines, firstAlertId } };
}
