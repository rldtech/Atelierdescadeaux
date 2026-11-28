import type { RestStation, RestRequest, ReservationPlan, ReservationError, TourResult } from "./types";

const integer = (n: unknown, min: number, max: number): n is number =>
  Number.isSafeInteger(n) && (n as number) >= min && (n as number) <= max;
const id = (s: unknown): s is string => typeof s === "string" && s.length > 0 && s.trim() === s;
const cmp = (a: string, b: string) => a < b ? -1 : a > b ? 1 : 0;

export function reserveRest(stations: RestStation[], requests: RestRequest[]): TourResult<ReservationPlan, ReservationError> {
  if (!Array.isArray(stations) || !Array.isArray(requests)) return { ok: false, code: "INVALID_INPUT" };
  for (const station of stations) {
    if (!station || typeof station !== "object" || Array.isArray(station) || !id(station.id) ||
      !integer(station.capacity, 0, 1000) || !integer(station.opensAt, 0, 100_000) ||
      !integer(station.closesAt, 0, 100_000) || station.opensAt >= station.closesAt) return { ok: false, code: "INVALID_INPUT" };
  }
  for (const request of requests) {
    if (!request || typeof request !== "object" || Array.isArray(request) || !id(request.id) ||
      !integer(request.start, 0, 100_000) || !integer(request.end, 0, 100_000) ||
      request.start >= request.end || !integer(request.partySize, 1, 1000) || !integer(request.priority, -1000, 1000)) return { ok: false, code: "INVALID_INPUT" };
  }
  if (new Set(stations.map(s => s.id)).size !== stations.length || new Set(requests.map(r => r.id)).size !== requests.length) return { ok: false, code: "DUPLICATE_ID" };
  const locations = stations.map(s => ({ ...s, booked: [] as RestRequest[] })).sort((a, b) => cmp(a.id, b.id));
  const reservations: ReservationPlan["reservations"] = [];
  const rejected: string[] = [];
  for (const request of [...requests].sort((a, b) => b.priority - a.priority || cmp(a.id, b.id))) {
    const station = locations.find(s => {
      if (s.opensAt > request.start || s.closesAt < request.end || request.partySize > s.capacity) return false;
      const events: { time: number; delta: number }[] = [];
      for (const booking of s.booked) {
        if (booking.start < request.end && booking.end > request.start) {
          events.push({ time: Math.max(booking.start, request.start), delta: booking.partySize });
          events.push({ time: Math.min(booking.end, request.end), delta: -booking.partySize });
        }
      }
      events.sort((a, b) => a.time - b.time || a.delta - b.delta);
      let occupied = request.partySize;
      for (const event of events) {
        occupied += event.delta;
        if (occupied > s.capacity) return false;
      }
      return true;
    });
    if (!station) rejected.push(request.id);
    else { station.booked.push(request); reservations.push({ requestId: request.id, stationId: station.id }); }
  }
  return { ok: true, value: { reservations, rejected } };
}
