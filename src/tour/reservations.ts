import type { ReservationError, ReservationPlan, RestRequest, RestStation, TourResult } from "./types";

const integer = (value: unknown, min: number, max: number): value is number =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= min && value <= max;
const identifier = (value: unknown): value is string =>
  typeof value === "string" && value.length > 0 && value.trim() === value;
const compareIds = (a: string, b: string): number => a < b ? -1 : a > b ? 1 : 0;

export function reserveRest(stations: RestStation[], requests: RestRequest[]): TourResult<ReservationPlan, ReservationError> {
  if (!Array.isArray(stations) || !Array.isArray(requests)) return { ok: false, code: "INVALID_INPUT" };
  for (const station of stations) {
    if (!station || typeof station !== "object" || Array.isArray(station) || !identifier(station.id) ||
      !integer(station.capacity, 0, 1000) || !integer(station.opensAt, 0, 100_000) ||
      !integer(station.closesAt, 0, 100_000) || station.opensAt >= station.closesAt) return { ok: false, code: "INVALID_INPUT" };
  }
  for (const request of requests) {
    if (!request || typeof request !== "object" || Array.isArray(request) || !identifier(request.id) ||
      !integer(request.start, 0, 100_000) || !integer(request.end, 0, 100_000) || request.start >= request.end ||
      !integer(request.partySize, 1, 1000) || !integer(request.priority, -1000, 1000)) return { ok: false, code: "INVALID_INPUT" };
  }
  if (new Set(stations.map((station) => station.id)).size !== stations.length ||
    new Set(requests.map((request) => request.id)).size !== requests.length) return { ok: false, code: "DUPLICATE_ID" };
  const sortedStations = [...stations].sort((a, b) => compareIds(a.id, b.id));
  const sortedRequests = [...requests].sort((a, b) => b.priority - a.priority || compareIds(a.id, b.id));
  const bookings = new Map<string, RestRequest[]>(stations.map((station) => [station.id, []]));
  const result: ReservationPlan = { reservations: [], rejected: [] };
  for (const request of sortedRequests) {
    let selected: RestStation | undefined;
    for (const station of sortedStations) {
      if (station.opensAt > request.start || station.closesAt < request.end || request.partySize > station.capacity) continue;
      const events: { time: number; delta: number }[] = [];
      for (const booking of bookings.get(station.id)!) {
        if (booking.start < request.end && booking.end > request.start) {
          events.push({ time: Math.max(booking.start, request.start), delta: booking.partySize });
          events.push({ time: Math.min(booking.end, request.end), delta: -booking.partySize });
        }
      }
      events.sort((a, b) => a.time - b.time || a.delta - b.delta);
      let occupied = request.partySize;
      let fits = true;
      for (const event of events) {
        occupied += event.delta;
        if (occupied > station.capacity) {
          fits = false;
          break;
        }
      }
      if (fits) {
        selected = station;
        break;
      }
    }
    if (selected) {
      bookings.get(selected.id)!.push(request);
      result.reservations.push({ requestId: request.id, stationId: selected.id });
    } else result.rejected.push(request.id);
  }
  return { ok: true, value: result };
}
