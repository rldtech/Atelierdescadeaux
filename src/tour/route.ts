import type { RouteStop, RoutePlan, RouteError, TourResult } from "./types";

const integer = (n: unknown, min: number, max: number): n is number =>
  typeof n === "number" && Number.isSafeInteger(n) && n >= min && n <= max;
const id = (s: unknown): s is string => typeof s === "string" && s.length > 0 && s.trim() === s;
const compare = (a: string, b: string): number => a < b ? -1 : a > b ? 1 : 0;

export function planRoute(stops: RouteStop[], startX: number, startY: number, startAt: number): TourResult<RoutePlan, RouteError> {
  if (!Array.isArray(stops) || !integer(startX, -1000, 1000) || !integer(startY, -1000, 1000) ||
    !integer(startAt, 0, 100000) || Array.from(stops).some(s =>
      !s || typeof s !== "object" || Array.isArray(s) || !id(s.id) || !integer(s.x, -1000, 1000) ||
      !integer(s.y, -1000, 1000) || !integer(s.serviceMinutes, 0, 1000) ||
      !integer(s.opensAt, 0, 100000) || !integer(s.closesAt, 0, 100000) || s.opensAt > s.closesAt)) {
    return { ok: false, code: "INVALID_INPUT" };
  }
  if (new Set(stops.map(s => s.id)).size !== stops.length) return { ok: false, code: "DUPLICATE_ID" };
  let x = startX, y = startY, finishAt = startAt, distance = 0;
  const remaining = [...stops];
  const visits: RoutePlan["visits"] = [];
  while (remaining.length) {
    let bestIndex = -1, bestStart = Infinity, bestDistance = Infinity, bestArrival = 0;
    for (let i = 0; i < remaining.length; i++) {
      const s = remaining[i]!;
      const d = Math.abs(s.x - x) + Math.abs(s.y - y);
      const arrival = finishAt + d;
      const start = Math.max(arrival, s.opensAt);
      if (start + s.serviceMinutes <= s.closesAt &&
        (start < bestStart || (start === bestStart && (d < bestDistance ||
          (d === bestDistance && bestIndex >= 0 && s.id < remaining[bestIndex]!.id))))) {
        bestIndex = i; bestStart = start; bestDistance = d; bestArrival = arrival;
      }
    }
    if (bestIndex < 0) break;
    const s = remaining.splice(bestIndex, 1)[0]!;
    finishAt = bestStart + s.serviceMinutes;
    distance += bestDistance;
    visits.push({ id: s.id, arrival: bestArrival, start: bestStart, departure: finishAt });
    x = s.x; y = s.y;
  }
  if (finishAt > 1_000_000 || distance > 1_000_000) return { ok: false, code: "LIMIT_EXCEEDED" };
  return { ok: true, value: { visits, skipped: remaining.map(s => s.id).sort(compare), finishAt, distance } };
}
