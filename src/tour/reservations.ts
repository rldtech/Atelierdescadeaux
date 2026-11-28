import type { RestStation, RestRequest, ReservationPlan, ReservationError, TourResult } from "./types";

const id = (v: unknown): v is string => typeof v === "string" && v.length > 0 && v.trim() === v;
const int = (v: unknown, min: number, max: number): v is number => Number.isSafeInteger(v) && (v as number) >= min && (v as number) <= max;
const cmp = (a: string, b: string) => a < b ? -1 : a > b ? 1 : 0;

export function reserveRest(stations: RestStation[], requests: RestRequest[]): TourResult<ReservationPlan, ReservationError> {
  if (!Array.isArray(stations) || !Array.isArray(requests) || !Array.from(stations).every(s => s !== null && typeof s === "object" && id(s.id) && int(s.capacity, 0, 1000) && int(s.opensAt, 0, 100000) && int(s.closesAt, 0, 100000) && s.opensAt < s.closesAt) || !Array.from(requests).every(r => r !== null && typeof r === "object" && id(r.id) && int(r.start, 0, 100000) && int(r.end, 0, 100000) && r.start < r.end && int(r.partySize, 1, 1000) && int(r.priority, -1000, 1000))) return { ok: false, code: "INVALID_INPUT" };
  if (new Set(stations.map(s => s.id)).size !== stations.length || new Set(requests.map(r => r.id)).size !== requests.length) return { ok: false, code: "DUPLICATE_ID" };
  const state = stations.map(s => ({ station: s, booked: [] as RestRequest[] })).sort((a, b) => cmp(a.station.id, b.station.id));
  const reservations: ReservationPlan["reservations"] = [], rejected: string[] = [];
  for (const request of [...requests].sort((a, b) => b.priority - a.priority || cmp(a.id, b.id))) {
    const chosen = state.find(({ station, booked }) => {
      if (station.opensAt > request.start || station.closesAt < request.end || request.partySize > station.capacity) return false;
      const events: { time: number; delta: number }[] = [];
      for (const b of booked) {
        if (b.start < request.end && request.start < b.end) {
          events.push({ time: Math.max(b.start, request.start), delta: b.partySize }, { time: Math.min(b.end, request.end), delta: -b.partySize });
        }
      }
      events.sort((a, b) => a.time - b.time || a.delta - b.delta);
      let occupancy = request.partySize;
      for (const event of events) { occupancy += event.delta; if (occupancy > station.capacity) return false; }
      return true;
    });
    if (!chosen) rejected.push(request.id);
    else { chosen.booked.push(request); reservations.push({ requestId: request.id, stationId: chosen.station.id }); }
  }
  return { ok: true, value: { reservations, rejected } };
}
