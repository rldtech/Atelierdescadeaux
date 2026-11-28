import type { BeaconError, BeaconReading, BeaconReport, TourResult } from "./types";

const integer = (value: unknown, min: number, max: number): value is number =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= min && value <= max;
const id = (value: unknown): value is string =>
  typeof value === "string" && value.length > 0 && value.trim() === value;
const compare = (a: string, b: string): number => a < b ? -1 : a > b ? 1 : 0;

export function assessBeacons(readings: BeaconReading[], now: number, maxAge: number, minSignal: number): TourResult<BeaconReport, BeaconError> {
  if (!Array.isArray(readings) || !integer(now, 0, 100_000) || !integer(maxAge, 0, 100_000) ||
    !integer(minSignal, 0, 100)) return { ok: false, code: "INVALID_INPUT" };
  for (const reading of readings) {
    if (!reading || typeof reading !== "object" || !id(reading.id) || !id(reading.beacon) ||
      !integer(reading.minute, 0, 100_000) || reading.minute > now || !integer(reading.signal, 0, 100)) {
      return { ok: false, code: "INVALID_INPUT" };
    }
  }
  if (new Set(readings.map((reading) => reading.id)).size !== readings.length) return { ok: false, code: "DUPLICATE_ID" };
  const latest = new Map<string, BeaconReading>();
  for (const reading of readings) {
    const prior = latest.get(reading.beacon);
    if (!prior || reading.minute > prior.minute || (reading.minute === prior.minute && compare(reading.id, prior.id) < 0)) {
      latest.set(reading.beacon, reading);
    }
  }
  const beacons: BeaconReport["beacons"] = [...latest.entries()].sort(([a], [b]) => compare(a, b)).map(([beacon, reading]) => {
    const age = now - reading.minute;
    return { beacon, latestId: reading.id, age, status: age > maxAge ? "stale" : reading.signal < minSignal ? "weak" : "ok" };
  });
  return { ok: true, value: { beacons } };
}
