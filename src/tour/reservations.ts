import type { ReservationError, ReservationPlan, RestRequest, RestStation, TourResult } from "./types";

const isId = (value: unknown): value is string =>
  typeof value === "string" && value.length > 0 && value.trim() === value;
const inRange = (value: unknown, min: number, max: number): value is number =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= min && value <= max;
const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const compare = (a: string, b: string): number => a < b ? -1 : a > b ? 1 : 0;

export function reserveRest(
  stations: RestStation[], requests: RestRequest[],
): TourResult<ReservationPlan, ReservationError> {
  if (!Array.isArray(stations) || !Array.isArray(requests)) return { ok: false, code: "INVALID_INPUT" };
  for (const station of stations) {
    if (!isRecord(station) || !isId(station.id) || !inRange(station.capacity, 0, 1000) ||
        !inRange(station.opensAt, 0, 100000) || !inRange(station.closesAt, 0, 100000) ||
        station.opensAt >= station.closesAt) return { ok: false, code: "INVALID_INPUT" };
  }
  for (const request of requests) {
    if (!isRecord(request) || !isId(request.id) || !inRange(request.start, 0, 100000) ||
        !inRange(request.end, 0, 100000) || request.start >= request.end ||
        !inRange(request.partySize, 1, 1000) || !inRange(request.priority, -1000, 1000)) {
      return { ok: false, code: "INVALID_INPUT" };
    }
  }
  if (new Set(stations.map(s => s.id)).size !== stations.length ||
      new Set(requests.map(r => r.id)).size !== requests.length) {
    return { ok: false, code: "DUPLICATE_ID" };
  }

  const sortedStations = [...stations].sort((a, b) => compare(a.id, b.id));
  const sortedRequests = [...requests].sort((a, b) => b.priority - a.priority || compare(a.id, b.id));
  const occupied = new Map<string, RestRequest[]>(stations.map(s => [s.id, []]));
  const reservations: ReservationPlan["reservations"] = [];
  const rejected: string[] = [];
  for (const request of sortedRequests) {
    const station = sortedStations.find(s => {
      if (s.opensAt > request.start || s.closesAt < request.end || request.partySize > s.capacity) return false;
      const events: { time: number; delta: number }[] = [];
      for (const existing of occupied.get(s.id)!) {
        if (existing.start < request.end && request.start < existing.end) {
          events.push({ time: Math.max(existing.start, request.start), delta: existing.partySize });
          events.push({ time: Math.min(existing.end, request.end), delta: -existing.partySize });
        }
      }
      events.sort((a, b) => a.time - b.time || a.delta - b.delta);
      let total = request.partySize;
      for (const event of events) {
        total += event.delta;
        if (total > s.capacity) return false;
      }
      return true;
    });
    if (station) {
      occupied.get(station.id)!.push(request);
      reservations.push({ requestId: request.id, stationId: station.id });
    } else rejected.push(request.id);
  }
  return { ok: true, value: { reservations, rejected } };
}
