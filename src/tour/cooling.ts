import type { TemperatureSample, CoolingReport, CoolingError, TourResult } from "./types";

const integer = (n: unknown, min: number, max: number): n is number =>
  typeof n === "number" && Number.isSafeInteger(n) && n >= min && n <= max;
const id = (s: unknown): s is string => typeof s === "string" && s.length > 0 && s.trim() === s;
const compare = (a: string, b: string): number => a < b ? -1 : a > b ? 1 : 0;

export function monitorCooling(samples: TemperatureSample[], minC: number, maxC: number, alertAfter: number): TourResult<CoolingReport, CoolingError> {
  if (!Array.isArray(samples) || !integer(minC, -80, 60) || !integer(maxC, -80, 60) ||
      minC > maxC || !integer(alertAfter, 1, 1000)) return { ok: false, code: "INVALID_INPUT" };
  for (const s of samples) {
    if (!s || typeof s !== "object" || Array.isArray(s) || !id(s.id) ||
        !integer(s.minute, 0, 100_000) || !integer(s.temperatureC, -80, 60))
      return { ok: false, code: "INVALID_INPUT" };
  }
  if (new Set(samples.map(s => s.id)).size !== samples.length) return { ok: false, code: "DUPLICATE_ID" };
  let consecutive = 0;
  let firstAlertId: string | null = null;
  const result = [...samples].sort((a, b) => a.minute - b.minute || compare(a.id, b.id)).map(s => {
    const outside = s.temperatureC < minC || s.temperatureC > maxC;
    consecutive = outside ? consecutive + 1 : 0;
    const alert = consecutive >= alertAfter;
    if (alert && firstAlertId === null) firstAlertId = s.id;
    return { id: s.id, outside, consecutive, alert };
  });
  return { ok: true, value: { samples: result, firstAlertId } };
}
