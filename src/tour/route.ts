import type { RouteError, RoutePlan, RouteStop, TourResult } from "./types";

const integer = (value: unknown, min: number, max: number): value is number =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= min && value <= max;
const id = (value: unknown): value is string =>
  typeof value === "string" && value.length > 0 && value.trim() === value;

export function planRoute(
  stops: RouteStop[], startX: number, startY: number, startAt: number,
): TourResult<RoutePlan, RouteError> {
  if (!Array.isArray(stops) || !integer(startX, -1000, 1000) ||
    !integer(startY, -1000, 1000) || !integer(startAt, 0, 100000)) {
    return { ok: false, code: "INVALID_INPUT" };
  }
  for (const stop of stops) {
    if (!stop || typeof stop !== "object" || Array.isArray(stop) || !id(stop.id) ||
      !integer(stop.x, -1000, 1000) || !integer(stop.y, -1000, 1000) ||
      !integer(stop.serviceMinutes, 0, 1000) || !integer(stop.opensAt, 0, 100000) ||
      !integer(stop.closesAt, 0, 100000) || stop.opensAt > stop.closesAt) {
      return { ok: false, code: "INVALID_INPUT" };
    }
  }
  if (new Set(stops.map(stop => stop.id)).size !== stops.length) return { ok: false, code: "DUPLICATE_ID" };

  const remaining = stops.slice();
  const visits: RoutePlan["visits"] = [];
  let x = startX, y = startY, time = startAt, distance = 0;
  while (remaining.length) {
    let chosen = -1, bestStart = Infinity, bestDistance = Infinity, bestArrival = 0;
    for (let i = 0; i < remaining.length; i++) {
      const stop = remaining[i]!;
      const leg = Math.abs(stop.x - x) + Math.abs(stop.y - y);
      const arrival = time + leg;
      const start = Math.max(arrival, stop.opensAt);
      if (start + stop.serviceMinutes > stop.closesAt) continue;
      if (start < bestStart || (start === bestStart && (leg < bestDistance ||
        (leg === bestDistance && (chosen < 0 || stop.id < remaining[chosen]!.id))))) {
        chosen = i;
        bestStart = start;
        bestDistance = leg;
        bestArrival = arrival;
      }
    }
    if (chosen < 0) break;
    const stop = remaining.splice(chosen, 1)[0]!;
    time = bestStart + stop.serviceMinutes;
    distance += bestDistance;
    visits.push({ id: stop.id, arrival: bestArrival, start: bestStart, departure: time });
    x = stop.x;
    y = stop.y;
  }
  if (time > 1000000 || distance > 1000000) return { ok: false, code: "LIMIT_EXCEEDED" };
  const skipped = remaining.map(stop => stop.id).sort((a, b) => a < b ? -1 : a > b ? 1 : 0);
  return { ok: true, value: { visits, skipped, finishAt: time, distance } };
}
