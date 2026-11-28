import type {
  ReservationError,
  ReservationPlan,
  RestRequest,
  RestStation,
  TourResult,
} from "./types";

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function isId(value: unknown): value is string {
  return typeof value === "string" && value.length > 0 && value.trim() === value;
}

function isInteger(value: unknown, min: number, max: number): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= min && value <= max;
}

function validStation(value: unknown): value is RestStation {
  return isRecord(value)
    && isId(value.id)
    && isInteger(value.capacity, 0, 1000)
    && isInteger(value.opensAt, 0, 100000)
    && isInteger(value.closesAt, 0, 100000)
    && value.opensAt < value.closesAt;
}

function validRequest(value: unknown): value is RestRequest {
  return isRecord(value)
    && isId(value.id)
    && isInteger(value.start, 0, 100000)
    && isInteger(value.end, 0, 100000)
    && value.start < value.end
    && isInteger(value.partySize, 1, 1000)
    && isInteger(value.priority, -1000, 1000);
}

function hasDuplicates(values: { id: string }[]): boolean {
  return new Set(values.map((value) => value.id)).size !== values.length;
}

function compareIds(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

function fits(station: RestStation, request: RestRequest, accepted: RestRequest[]): boolean {
  if (station.opensAt > request.start || station.closesAt < request.end || request.partySize > station.capacity) {
    return false;
  }

  const events: { time: number; change: number }[] = [];
  for (const other of accepted) {
    if (other.start < request.end && request.start < other.end) {
      events.push({ time: Math.max(other.start, request.start), change: other.partySize });
      events.push({ time: Math.min(other.end, request.end), change: -other.partySize });
    }
  }
  events.sort((a, b) => a.time - b.time || a.change - b.change);
  let occupied = request.partySize;
  for (const event of events) {
    occupied += event.change;
    if (occupied > station.capacity) return false;
  }
  return true;
}

export function reserveRest(
  stations: RestStation[],
  requests: RestRequest[],
): TourResult<ReservationPlan, ReservationError> {
  if (!Array.isArray(stations) || !Array.isArray(requests)) {
    return { ok: false, code: "INVALID_INPUT" };
  }
  for (const station of stations) {
    if (!validStation(station)) return { ok: false, code: "INVALID_INPUT" };
  }
  for (const request of requests) {
    if (!validRequest(request)) return { ok: false, code: "INVALID_INPUT" };
  }
  if (hasDuplicates(stations) || hasDuplicates(requests)) {
    return { ok: false, code: "DUPLICATE_ID" };
  }

  const orderedStations = [...stations].sort((a, b) => compareIds(a.id, b.id));
  const orderedRequests = [...requests].sort(
    (a, b) => b.priority - a.priority || compareIds(a.id, b.id),
  );
  const accepted = new Map(orderedStations.map((station) => [station.id, [] as RestRequest[]]));
  const value: ReservationPlan = { reservations: [], rejected: [] };
  for (const request of orderedRequests) {
    const station = orderedStations.find((candidate) =>
      fits(candidate, request, accepted.get(candidate.id)!),
    );
    if (!station) {
      value.rejected.push(request.id);
      continue;
    }
    accepted.get(station.id)!.push(request);
    value.reservations.push({ requestId: request.id, stationId: station.id });
  }
  return { ok: true, value };
}
