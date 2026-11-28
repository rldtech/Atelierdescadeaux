import type { ReservationError, ReservationPlan, RestRequest, RestStation, TourResult } from "./types";

const integer = (n: unknown, min: number, max: number): n is number =>
  typeof n === "number" && Number.isSafeInteger(n) && n >= min && n <= max;
const id = (v: unknown): v is string => typeof v === "string" && v.length > 0 && v.trim() === v;
const compare = (a: string, b: string): number => a < b ? -1 : a > b ? 1 : 0;

export function reserveRest(stations: RestStation[], requests: RestRequest[]): TourResult<ReservationPlan, ReservationError> {
  if (!Array.isArray(stations) || !Array.isArray(requests)) return { ok: false, code: "INVALID_INPUT" };
  for (const s of stations) {
    if (!s || typeof s !== "object" || !id(s.id) || !integer(s.capacity, 0, 1000) ||
      !integer(s.opensAt, 0, 100000) || !integer(s.closesAt, 0, 100000) || s.opensAt >= s.closesAt) {
      return { ok: false, code: "INVALID_INPUT" };
    }
  }
  for (const r of requests) {
    if (!r || typeof r !== "object" || !id(r.id) || !integer(r.start, 0, 100000) ||
      !integer(r.end, 0, 100000) || r.start >= r.end || !integer(r.partySize, 1, 1000) ||
      !integer(r.priority, -1000, 1000)) return { ok: false, code: "INVALID_INPUT" };
  }
  if (new Set(stations.map(s => s.id)).size !== stations.length || new Set(requests.map(r => r.id)).size !== requests.length) {
    return { ok: false, code: "DUPLICATE_ID" };
  }
  const states = stations.map(station => ({ station, booked: [] as RestRequest[] }))
    .sort((a, b) => compare(a.station.id, b.station.id));
  const reservations: ReservationPlan["reservations"] = [];
  const rejected: string[] = [];
  for (const request of [...requests].sort((a, b) => b.priority - a.priority || compare(a.id, b.id))) {
    const state = states.find(({ station, booked }) => {
      if (station.opensAt > request.start || station.closesAt < request.end || request.partySize > station.capacity) return false;
      const events: { time: number; delta: number }[] = [];
      for (const b of booked) {
        if (b.start < request.end && b.end > request.start) {
          events.push({ time: Math.max(b.start, request.start), delta: b.partySize });
          events.push({ time: Math.min(b.end, request.end), delta: -b.partySize });
        }
      }
      events.sort((a, b) => a.time - b.time || a.delta - b.delta);
      let occupancy = request.partySize;
      for (const event of events) {
        occupancy += event.delta;
        if (occupancy > station.capacity) return false;
      }
      return true;
    });
    if (!state) rejected.push(request.id);
    else {
      state.booked.push(request);
      reservations.push({ requestId: request.id, stationId: state.station.id });
    }
  }
  return { ok: true, value: { reservations, rejected } };
}
