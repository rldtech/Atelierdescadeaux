import type { ReservationError, ReservationPlan, RestRequest, RestStation, TourResult } from "./types";

const integerIn = (value: unknown, min: number, max: number): value is number =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= min && value <= max;
const validId = (value: unknown): value is string =>
  typeof value === "string" && value.length > 0 && value.trim() === value;
const hasDuplicates = (items: { id: string }[]): boolean =>
  new Set(items.map((item) => item.id)).size !== items.length;

export function reserveRest(
  stations: RestStation[], requests: RestRequest[],
): TourResult<ReservationPlan, ReservationError> {
  if (!Array.isArray(stations) || !Array.isArray(requests)) {
    return { ok: false, code: "INVALID_INPUT" };
  }
  for (const station of stations) {
    if (
      station === null || typeof station !== "object" || !validId(station.id) ||
      !integerIn(station.capacity, 0, 1000) ||
      !integerIn(station.opensAt, 0, 100_000) || !integerIn(station.closesAt, 0, 100_000) ||
      station.opensAt >= station.closesAt
    ) return { ok: false, code: "INVALID_INPUT" };
  }
  for (const request of requests) {
    if (
      request === null || typeof request !== "object" || !validId(request.id) ||
      !integerIn(request.start, 0, 100_000) || !integerIn(request.end, 0, 100_000) ||
      request.start >= request.end || !integerIn(request.partySize, 1, 1000) ||
      !integerIn(request.priority, -1000, 1000)
    ) return { ok: false, code: "INVALID_INPUT" };
  }
  if (hasDuplicates(stations) || hasDuplicates(requests)) return { ok: false, code: "DUPLICATE_ID" };

  const available = stations.map((station) => ({ station, booked: [] as RestRequest[] }))
    .sort((a, b) => a.station.id < b.station.id ? -1 : a.station.id > b.station.id ? 1 : 0);
  const ordered = [...requests].sort((a, b) =>
    b.priority - a.priority || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const reservations: ReservationPlan["reservations"] = [];
  const rejected: string[] = [];
  for (const request of ordered) {
    const destination = available.find(({ station, booked }) => {
      if (station.opensAt > request.start || station.closesAt < request.end || request.partySize > station.capacity) return false;
      const events: { time: number; delta: number }[] = [];
      for (const previous of booked) {
        if (previous.start < request.end && request.start < previous.end) {
          events.push({ time: Math.max(previous.start, request.start), delta: previous.partySize });
          events.push({ time: Math.min(previous.end, request.end), delta: -previous.partySize });
        }
      }
      events.sort((a, b) => a.time - b.time || a.delta - b.delta);
      let occupied = request.partySize;
      for (const event of events) {
        occupied += event.delta;
        if (occupied > station.capacity) return false;
      }
      return true;
    });
    if (destination === undefined) rejected.push(request.id);
    else {
      destination.booked.push(request);
      reservations.push({ requestId: request.id, stationId: destination.station.id });
    }
  }
  return { ok: true, value: { reservations, rejected } };
}
