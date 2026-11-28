import type { RestStation, RestRequest, ReservationPlan, ReservationError, TourResult } from "./types";
const id = (v: unknown): v is string => typeof v === "string" && v.length > 0 && v.trim() === v;
const num = (v: unknown, min: number, max: number): v is number => typeof v === "number" && Number.isSafeInteger(v) && v >= min && v <= max;
const cmp = (a: string, b: string) => a < b ? -1 : a > b ? 1 : 0;
export function reserveRest(stations: RestStation[], requests: RestRequest[]): TourResult<ReservationPlan, ReservationError> {
  if (!Array.isArray(stations) || !Array.isArray(requests) || !Array.from(stations).every(s => s != null && typeof s === "object" && !Array.isArray(s) && id(s.id) && num(s.capacity, 0, 1000) && num(s.opensAt, 0, 100000) && num(s.closesAt, 0, 100000) && s.opensAt < s.closesAt) || !Array.from(requests).every(r => r != null && typeof r === "object" && !Array.isArray(r) && id(r.id) && num(r.start, 0, 100000) && num(r.end, 0, 100000) && r.start < r.end && num(r.partySize, 1, 1000) && num(r.priority, -1000, 1000))) return { ok: false, code: "INVALID_INPUT" };
  if (new Set(stations.map(s => s.id)).size !== stations.length || new Set(requests.map(r => r.id)).size !== requests.length) return { ok: false, code: "DUPLICATE_ID" };
  const states = stations.map(s => ({ station: s, bookings: [] as RestRequest[] })).sort((a, b) => cmp(a.station.id, b.station.id));
  const reservations: ReservationPlan["reservations"] = [], rejected: string[] = [];
  for (const r of [...requests].sort((a, b) => b.priority - a.priority || cmp(a.id, b.id))) {
    const state = states.find(s => {
      if (s.station.opensAt > r.start || s.station.closesAt < r.end || r.partySize > s.station.capacity) return false;
      const events: { time: number; delta: number }[] = [];
      for (const b of s.bookings) if (b.start < r.end && b.end > r.start) { events.push({ time: Math.max(b.start, r.start), delta: b.partySize }, { time: Math.min(b.end, r.end), delta: -b.partySize }); }
      events.sort((a, b) => a.time - b.time || a.delta - b.delta);
      let used = r.partySize;
      for (const event of events) { used += event.delta; if (used > s.station.capacity) return false; }
      return true;
    });
    if (!state) rejected.push(r.id); else { state.bookings.push(r); reservations.push({ requestId: r.id, stationId: state.station.id }); }
  }
  return { ok: true, value: { reservations, rejected } };
}
