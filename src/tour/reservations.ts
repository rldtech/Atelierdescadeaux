import type {
  ReservationError,
  ReservationPlan,
  RestRequest,
  RestStation,
  TourResult,
} from "./types";

const isId = (value: unknown): value is string =>
  typeof value === "string" && value.length > 0 && value.trim() === value;

const inRange = (value: unknown, min: number, max: number): value is number =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= min && value <= max;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const byId = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

export function reserveRest(
  stations: RestStation[],
  requests: RestRequest[],
): TourResult<ReservationPlan, ReservationError> {
  if (!Array.isArray(stations) || !Array.isArray(requests)) {
    return { ok: false, code: "INVALID_INPUT" };
  }

  for (const station of stations) {
    if (
      !isRecord(station) ||
      !isId(station.id) ||
      !inRange(station.capacity, 0, 1000) ||
      !inRange(station.opensAt, 0, 100000) ||
      !inRange(station.closesAt, 0, 100000) ||
      station.opensAt >= station.closesAt
    ) {
      return { ok: false, code: "INVALID_INPUT" };
    }
  }
  for (const request of requests) {
    if (
      !isRecord(request) ||
      !isId(request.id) ||
      !inRange(request.start, 0, 100000) ||
      !inRange(request.end, 0, 100000) ||
      request.start >= request.end ||
      !inRange(request.partySize, 1, 1000) ||
      !inRange(request.priority, -1000, 1000)
    ) {
      return { ok: false, code: "INVALID_INPUT" };
    }
  }

  if (
    new Set(stations.map((station) => station.id)).size !== stations.length ||
    new Set(requests.map((request) => request.id)).size !== requests.length
  ) {
    return { ok: false, code: "DUPLICATE_ID" };
  }

  const orderedStations = [...stations].sort((a, b) => byId(a.id, b.id));
  const orderedRequests = [...requests].sort(
    (a, b) => b.priority - a.priority || byId(a.id, b.id),
  );
  const accepted = new Map<string, RestRequest[]>();
  const reservations: ReservationPlan["reservations"] = [];
  const rejected: string[] = [];

  for (const request of orderedRequests) {
    const station = orderedStations.find((candidate) => {
      if (
        request.start < candidate.opensAt ||
        request.end > candidate.closesAt ||
        request.partySize > candidate.capacity
      ) {
        return false;
      }

      const events: { time: number; delta: number }[] = [];
      for (const other of accepted.get(candidate.id) ?? []) {
        if (other.start < request.end && request.start < other.end) {
          events.push(
            { time: Math.max(other.start, request.start), delta: other.partySize },
            { time: Math.min(other.end, request.end), delta: -other.partySize },
          );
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
      reservations.push({ requestId: request.id, stationId: station.id });
      const previous = accepted.get(station.id) ?? [];
      previous.push(request);
      accepted.set(station.id, previous);
    } else {
      rejected.push(request.id);
    }
  }
  return { ok: true, value: { reservations, rejected } };
}
