import type { BeaconReading, BeaconReport, BeaconError, TourResult } from "./types";

const id = (v: unknown): v is string => typeof v === "string" && v.length > 0 && v.trim() === v;
const int = (v: unknown, min: number, max: number): v is number => Number.isSafeInteger(v) && (v as number) >= min && (v as number) <= max;
const cmp = (a: string, b: string) => a < b ? -1 : a > b ? 1 : 0;

export function assessBeacons(readings: BeaconReading[], now: number, maxAge: number, minSignal: number): TourResult<BeaconReport, BeaconError> {
  if (!int(now, 0, 100000) || !int(maxAge, 0, 100000) || !int(minSignal, 0, 100) || !Array.isArray(readings) || !Array.from(readings).every(r => r !== null && typeof r === "object" && id(r.id) && id(r.beacon) && int(r.minute, 0, 100000) && r.minute <= now && int(r.signal, 0, 100))) return { ok: false, code: "INVALID_INPUT" };
  if (new Set(readings.map(r => r.id)).size !== readings.length) return { ok: false, code: "DUPLICATE_ID" };
  const latest = new Map<string, BeaconReading>();
  for (const r of readings) {
    const old = latest.get(r.beacon);
    if (!old || r.minute > old.minute || (r.minute === old.minute && cmp(r.id, old.id) < 0)) latest.set(r.beacon, r);
  }
  const beacons: BeaconReport["beacons"] = [...latest.values()].sort((a, b) => cmp(a.beacon, b.beacon)).map(r => {
    const age = now - r.minute;
    return { beacon: r.beacon, latestId: r.id, age, status: age > maxAge ? "stale" : r.signal < minSignal ? "weak" : "ok" };
  });
  return { ok: true, value: { beacons } };
}
