import type { BeaconReading, BeaconReport, BeaconError, TourResult } from "./types";

const integer = (n: unknown, min: number, max: number): n is number =>
  typeof n === "number" && Number.isSafeInteger(n) && n >= min && n <= max;
const id = (s: unknown): s is string => typeof s === "string" && s.length > 0 && s.trim() === s;
const compare = (a: string, b: string): number => a < b ? -1 : a > b ? 1 : 0;

export function assessBeacons(readings: BeaconReading[], now: number, maxAge: number, minSignal: number): TourResult<BeaconReport, BeaconError> {
  if (!Array.isArray(readings) || !integer(now, 0, 100_000) || !integer(maxAge, 0, 100_000) ||
      !integer(minSignal, 0, 100)) return { ok: false, code: "INVALID_INPUT" };
  for (const reading of readings) {
    if (!reading || typeof reading !== "object" || Array.isArray(reading) || !id(reading.id) || !id(reading.beacon) ||
        !integer(reading.minute, 0, 100_000) || reading.minute > now || !integer(reading.signal, 0, 100))
      return { ok: false, code: "INVALID_INPUT" };
  }
  if (new Set(readings.map(r => r.id)).size !== readings.length) return { ok: false, code: "DUPLICATE_ID" };
  const latest = new Map<string, BeaconReading>();
  for (const reading of readings) {
    const old = latest.get(reading.beacon);
    if (!old || reading.minute > old.minute || (reading.minute === old.minute && compare(reading.id, old.id) < 0))
      latest.set(reading.beacon, reading);
  }
  const beacons: BeaconReport["beacons"] = [...latest.values()].sort((a, b) => compare(a.beacon, b.beacon)).map(reading => {
    const age = now - reading.minute;
    return { beacon: reading.beacon, latestId: reading.id, age, status: age > maxAge ? "stale" : reading.signal < minSignal ? "weak" : "ok" };
  });
  return { ok: true, value: { beacons } };
}
