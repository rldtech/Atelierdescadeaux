import type { ReservationError, ReservationPlan, RestRequest, RestStation, TourResult } from "./types";

const isId = (value: unknown): value is string =>
  typeof value === "string" && value.length > 0 && value.trim() === value;
const isInteger = (value: unknown, min: number, max: number): value is number =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= min && value <= max;

export function reserveRest(
  stations: RestStation[], requests: RestRequest[],
): TourResult<ReservationPlan, ReservationError> {
  if (!Array.isArray(stations) || !Array.isArray(requests)) {
    return { ok: false, code: "INVALID_INPUT" };
  }
  for (const station of stations) {
    if (
      !station || typeof station !== "object" || Array.isArray(station) || !isId(station.id) ||
      !isInteger(station.capacity, 0, 1000) ||
      !isInteger(station.opensAt, 0, 100_000) || !isInteger(station.closesAt, 0, 100_000) ||
      station.opensAt >= station.closesAt
    ) return { ok: false, code: "INVALID_INPUT" };
  }
  for (const request of requests) {
    if (
      !request || typeof request !== "object" || Array.isArray(request) || !isId(request.id) ||
      !isInteger(request.start, 0, 100_000) || !isInteger(request.end, 0, 100_000) ||
      request.start >= request.end || !isInteger(request.partySize, 1, 1000) ||
      !isInteger(request.priority, -1000, 1000)
    ) return { ok: false, code: "INVALID_INPUT" };
  }
  if (
    new Set(stations.map((station) => station.id)).size !== stations.length ||
    new Set(requests.map((request) => request.id)).size !== requests.length
  ) return { ok: false, code: "DUPLICATE_ID" };

  const orderedStations = stations.map((station) => ({ ...station, stays: [] as RestRequest[] }))
    .sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
  const orderedRequests = [...requests].sort((a, b) =>
    b.priority - a.priority || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const reservations: ReservationPlan["reservations"] = [];
  const rejected: string[] = [];
  for (const request of orderedRequests) {
    const station = orderedStations.find((candidate) => {
      if (request.start < candidate.opensAt || request.end > candidate.closesAt ||
          request.partySize > candidate.capacity) return false;
      const events: { time: number; delta: number }[] = [];
      for (const stay of candidate.stays) {
        if (stay.start < request.end && request.start < stay.end) {
          events.push({ time: Math.max(stay.start, request.start), delta: stay.partySize });
          events.push({ time: Math.min(stay.end, request.end), delta: -stay.partySize });
        }
      }
      events.sort((a, b) => a.time - b.time || a.delta - b.delta);
      let occupied = request.partySize;
      for (const event of events) {
        occupied += event.delta;
        if (occupied > candidate.capacity) return false;
      }
      return true;
    });
    if (station) {
      station.stays.push(request);
      reservations.push({ requestId: request.id, stationId: station.id });
    } else {
      rejected.push(request.id);
    }
  }
  return { ok: true, value: { reservations, rejected } };
}
