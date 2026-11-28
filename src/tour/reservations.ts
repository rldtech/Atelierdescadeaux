import type { RestStation, RestRequest, ReservationPlan, ReservationError, TourResult } from "./types";
const integer = (n: unknown, min: number, max: number) => typeof n === "number" && Number.isSafeInteger(n) && n >= min && n <= max;
const id = (s: unknown) => typeof s === "string" && s.length > 0 && s.trim() === s;
const cmp = (a: string, b: string) => a < b ? -1 : a > b ? 1 : 0;
export function reserveRest(stations: RestStation[], requests: RestRequest[]): TourResult<ReservationPlan, ReservationError> {
  if (!Array.isArray(stations) || !Array.isArray(requests) || !Array.from(stations).every(s => s !== null && typeof s === "object" && !Array.isArray(s) && id(s.id) && integer(s.capacity, 0, 1000) && integer(s.opensAt, 0, 100000) && integer(s.closesAt, 0, 100000) && s.opensAt < s.closesAt) || !Array.from(requests).every(r => r !== null && typeof r === "object" && !Array.isArray(r) && id(r.id) && integer(r.start, 0, 100000) && integer(r.end, 0, 100000) && r.start < r.end && integer(r.partySize, 1, 1000) && integer(r.priority, -1000, 1000))) return { ok: false, code: "INVALID_INPUT" };
  if (new Set(stations.map(s => s.id)).size !== stations.length || new Set(requests.map(r => r.id)).size !== requests.length) return { ok: false, code: "DUPLICATE_ID" };
  const state = stations.map(s => ({ station: s, booked: [] as RestRequest[] })).sort((a, b) => cmp(a.station.id, b.station.id));
  const reservations: ReservationPlan["reservations"] = [], rejected: string[] = [];
  for (const request of [...requests].sort((a, b) => b.priority - a.priority || cmp(a.id, b.id))) {
    const match = state.find(({ station, booked }) => {
      if (request.start < station.opensAt || request.end > station.closesAt || request.partySize > station.capacity) return false;
      const events: { time: number; delta: number }[] = [];
      for (const r of booked) if (r.start < request.end && request.start < r.end) {
        events.push({ time: Math.max(r.start, request.start), delta: r.partySize }, { time: Math.min(r.end, request.end), delta: -r.partySize });
      }
      events.sort((a, b) => a.time - b.time || a.delta - b.delta);
      let occupied = request.partySize;
      for (const event of events) { occupied += event.delta; if (occupied > station.capacity) return false; }
      return true;
    });
    if (!match) rejected.push(request.id);
    else { match.booked.push(request); reservations.push({ requestId: request.id, stationId: match.station.id }); }
  }
  return { ok: true, value: { reservations, rejected } };
}
