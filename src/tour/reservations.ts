import type { ReservationError, ReservationPlan, RestRequest, RestStation, TourResult } from "./types";

const integer = (value: unknown, min: number, max: number): value is number =>
  Number.isSafeInteger(value) && (value as number) >= min && (value as number) <= max;
const id = (value: unknown): value is string =>
  typeof value === "string" && value.length > 0 && value.trim() === value;
const compare = (a: string, b: string): number => a < b ? -1 : a > b ? 1 : 0;

export function reserveRest(stations: RestStation[], requests: RestRequest[]): TourResult<ReservationPlan, ReservationError> {
  if (!Array.isArray(stations) || !Array.isArray(requests)) return { ok: false, code: "INVALID_INPUT" };
  const ss = Array.from(stations), rs = Array.from(requests);
  if (!ss.every(s => s !== null && typeof s === "object" && !Array.isArray(s) && id(s.id) &&
    integer(s.capacity, 0, 1000) && integer(s.opensAt, 0, 100_000) && integer(s.closesAt, 0, 100_000) && s.opensAt < s.closesAt) ||
    !rs.every(r => r !== null && typeof r === "object" && !Array.isArray(r) && id(r.id) &&
      integer(r.start, 0, 100_000) && integer(r.end, 0, 100_000) && r.start < r.end &&
      integer(r.partySize, 1, 1000) && integer(r.priority, -1000, 1000))) {
    return { ok: false, code: "INVALID_INPUT" };
  }
  if (new Set(ss.map(s => s.id)).size !== ss.length || new Set(rs.map(r => r.id)).size !== rs.length) {
    return { ok: false, code: "DUPLICATE_ID" };
  }
  const available = ss.map(station => ({ station, bookings: [] as RestRequest[] }))
    .sort((a, b) => compare(a.station.id, b.station.id));
  const reservations: ReservationPlan["reservations"] = [], rejected: string[] = [];
  for (const request of rs.slice().sort((a, b) => b.priority - a.priority || compare(a.id, b.id))) {
    const selected = available.find(({ station, bookings }) => {
      if (request.start < station.opensAt || request.end > station.closesAt || request.partySize > station.capacity) return false;
      const changes: { minute: number; delta: number }[] = [];
      for (const booking of bookings) {
        if (booking.start < request.end && request.start < booking.end) {
          changes.push({ minute: Math.max(booking.start, request.start), delta: booking.partySize });
          changes.push({ minute: Math.min(booking.end, request.end), delta: -booking.partySize });
        }
      }
      changes.sort((a, b) => a.minute - b.minute || a.delta - b.delta);
      let occupied = request.partySize;
      for (const change of changes) {
        occupied += change.delta;
        if (occupied > station.capacity) return false;
      }
      return true;
    });
    if (!selected) rejected.push(request.id);
    else {
      selected.bookings.push(request);
      reservations.push({ requestId: request.id, stationId: selected.station.id });
    }
  }
  return { ok: true, value: { reservations, rejected } };
}
