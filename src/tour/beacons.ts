import type { BeaconReading, BeaconReport, BeaconError, TourResult } from "./types";
const id = (v: unknown): v is string => typeof v === "string" && v.length > 0 && v.trim() === v;
const num = (v: unknown, min: number, max: number): v is number => typeof v === "number" && Number.isSafeInteger(v) && v >= min && v <= max;
const cmp = (a: string, b: string) => a < b ? -1 : a > b ? 1 : 0;
export function assessBeacons(readings: BeaconReading[], now: number, maxAge: number, minSignal: number): TourResult<BeaconReport, BeaconError> {
  if (!Array.isArray(readings) || !num(now, 0, 100000) || !num(maxAge, 0, 100000) || !num(minSignal, 0, 100) || !Array.from(readings).every(r => r != null && typeof r === "object" && !Array.isArray(r) && id(r.id) && id(r.beacon) && num(r.minute, 0, 100000) && r.minute <= now && num(r.signal, 0, 100))) return { ok: false, code: "INVALID_INPUT" };
  if (new Set(readings.map(r => r.id)).size !== readings.length) return { ok: false, code: "DUPLICATE_ID" };
  const latest = new Map<string, BeaconReading>();
  for (const r of readings) { const prev = latest.get(r.beacon); if (!prev || r.minute > prev.minute || (r.minute === prev.minute && cmp(r.id, prev.id) < 0)) latest.set(r.beacon, r); }
  const beacons: BeaconReport["beacons"] = [...latest.values()].sort((a, b) => cmp(a.beacon, b.beacon)).map(r => { const age = now - r.minute; return { beacon: r.beacon, latestId: r.id, age, status: age > maxAge ? "stale" : r.signal < minSignal ? "weak" : "ok" }; });
  return { ok: true, value: { beacons } };
}
