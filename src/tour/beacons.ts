import type { BeaconReading, BeaconReport, BeaconError, TourResult } from "./types";
const integer = (n: unknown, min: number, max: number) => typeof n === "number" && Number.isSafeInteger(n) && n >= min && n <= max;
const id = (s: unknown) => typeof s === "string" && s.length > 0 && s.trim() === s;
const cmp = (a: string, b: string) => a < b ? -1 : a > b ? 1 : 0;
export function assessBeacons(readings: BeaconReading[], now: number, maxAge: number, minSignal: number): TourResult<BeaconReport, BeaconError> {
  if (!integer(now, 0, 100000) || !integer(maxAge, 0, 100000) || !integer(minSignal, 0, 100) || !Array.isArray(readings) || !Array.from(readings).every(r => r !== null && typeof r === "object" && !Array.isArray(r) && id(r.id) && id(r.beacon) && integer(r.minute, 0, 100000) && r.minute <= now && integer(r.signal, 0, 100))) return { ok: false, code: "INVALID_INPUT" };
  if (new Set(readings.map(r => r.id)).size !== readings.length) return { ok: false, code: "DUPLICATE_ID" };
  const latest = new Map<string, BeaconReading>();
  for (const reading of readings) {
    const prior = latest.get(reading.beacon);
    if (!prior || reading.minute > prior.minute || (reading.minute === prior.minute && cmp(reading.id, prior.id) < 0)) latest.set(reading.beacon, reading);
  }
  const beacons: BeaconReport["beacons"] = [...latest.values()].sort((a, b) => cmp(a.beacon, b.beacon)).map(r => {
    const age = now - r.minute;
    return { beacon: r.beacon, latestId: r.id, age, status: age > maxAge ? "stale" : r.signal < minSignal ? "weak" : "ok" };
  });
  return { ok: true, value: { beacons } };
}
