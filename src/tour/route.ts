import type { RouteError, RoutePlan, RouteStop, TourResult } from "./types";

const integer = (value: unknown, min: number, max: number): value is number =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= min && value <= max;
const identifier = (value: unknown): value is string =>
  typeof value === "string" && value.length > 0 && value.trim() === value;
const compare = (a: string, b: string): number => a < b ? -1 : a > b ? 1 : 0;

export function planRoute(
  stops: RouteStop[], startX: number, startY: number, startAt: number,
): TourResult<RoutePlan, RouteError> {
  if (!Array.isArray(stops) || !integer(startX, -1000, 1000) ||
      !integer(startY, -1000, 1000) || !integer(startAt, 0, 100000)) {
    return { ok: false, code: "INVALID_INPUT" };
  }
  for (const stop of stops) {
    if (!stop || typeof stop !== "object" || Array.isArray(stop) || !identifier(stop.id) ||
        !integer(stop.x, -1000, 1000) || !integer(stop.y, -1000, 1000) ||
        !integer(stop.serviceMinutes, 0, 1000) ||
        !integer(stop.opensAt, 0, 100000) || !integer(stop.closesAt, 0, 100000) ||
        stop.opensAt > stop.closesAt) {
      return { ok: false, code: "INVALID_INPUT" };
    }
  }
  if (new Set(stops.map(stop => stop.id)).size !== stops.length) {
    return { ok: false, code: "DUPLICATE_ID" };
  }
  const remaining = [...stops];
  const visits: RoutePlan["visits"] = [];
  let x = startX, y = startY, time = startAt, distance = 0;
  while (remaining.length > 0) {
    let bestIndex = -1, bestDistance = 0, bestArrival = 0, bestStart = 0;
    for (let index = 0; index < remaining.length; index++) {
      const stop = remaining[index]!;
      const travel = Math.abs(stop.x - x) + Math.abs(stop.y - y);
      const arrival = time + travel;
      const start = Math.max(arrival, stop.opensAt);
      if (start + stop.serviceMinutes > stop.closesAt) continue;
      if (bestIndex === -1 || start < bestStart ||
          (start === bestStart && (travel < bestDistance ||
          (travel === bestDistance && compare(stop.id, remaining[bestIndex]!.id) < 0)))) {
        bestIndex = index;
        bestDistance = travel;
        bestArrival = arrival;
        bestStart = start;
      }
    }
    if (bestIndex === -1) break;
    const stop = remaining.splice(bestIndex, 1)[0]!;
    time = bestStart + stop.serviceMinutes;
    distance += bestDistance;
    if (time > 1000000 || distance > 1000000) return { ok: false, code: "LIMIT_EXCEEDED" };
    visits.push({ id: stop.id, arrival: bestArrival, start: bestStart, departure: time });
    x = stop.x;
    y = stop.y;
  }
  return { ok: true, value: {
    visits, skipped: remaining.map(stop => stop.id).sort(compare), finishAt: time, distance,
  } };
}
