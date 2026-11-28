import type { RestStation, RestRequest, ReservationPlan, ReservationError, TourResult } from "./types";

const integer = (n: unknown, min: number, max: number): n is number =>
  typeof n === "number" && Number.isSafeInteger(n) && n >= min && n <= max;
const id = (s: unknown): s is string => typeof s === "string" && s.length > 0 && s.trim() === s;
const compare = (a: string, b: string): number => a < b ? -1 : a > b ? 1 : 0;

export function reserveRest(stations: RestStation[], requests: RestRequest[]): TourResult<ReservationPlan, ReservationError> {
  if (!Array.isArray(stations) || !Array.isArray(requests) ||
    !Array.from(stations).every(s => s !== null && typeof s === "object" && !Array.isArray(s) && id(s.id) &&
      integer(s.capacity, 0, 1000) && integer(s.opensAt, 0, 100000) && integer(s.closesAt, 0, 100000) && s.opensAt < s.closesAt) ||
    !Array.from(requests).every(r => r !== null && typeof r === "object" && !Array.isArray(r) && id(r.id) &&
      integer(r.start, 0, 100000) && integer(r.end, 0, 100000) && r.start < r.end &&
      integer(r.partySize, 1, 1000) && integer(r.priority, -1000, 1000))) return { ok: false, code: "INVALID_INPUT" };
  if (new Set(stations.map(s => s.id)).size !== stations.length || new Set(requests.map(r => r.id)).size !== requests.length)
    return { ok: false, code: "DUPLICATE_ID" };
  const reservations: ReservationPlan["reservations"] = [];
  const rejected: string[] = [];
  const occupied = new Map<string, RestRequest[]>();
  const sortedStations = [...stations].sort((a, b) => compare(a.id, b.id));
  for (const r of [...requests].sort((a, b) => b.priority - a.priority || compare(a.id, b.id))) {
    const station = sortedStations.find(s => {
      if (s.opensAt > r.start || s.closesAt < r.end || r.partySize > s.capacity) return false;
      const events: { time: number; delta: number }[] = [];
      for (const other of occupied.get(s.id) ?? []) {
        if (other.start < r.end && r.start < other.end) {
          events.push({ time: Math.max(r.start, other.start), delta: other.partySize });
          events.push({ time: Math.min(r.end, other.end), delta: -other.partySize });
        }
      }
      events.sort((a, b) => a.time - b.time || a.delta - b.delta);
      let total = r.partySize;
      for (const event of events) {
        total += event.delta;
        if (total > s.capacity) return false;
      }
      return true;
    });
    if (!station) rejected.push(r.id);
    else {
      reservations.push({ requestId: r.id, stationId: station.id });
      const list = occupied.get(station.id) ?? [];
      list.push(r);
      occupied.set(station.id, list);
    }
  }
  return { ok: true, value: { reservations, rejected } };
}
