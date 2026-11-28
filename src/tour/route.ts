import type { RouteStop, RoutePlan, RouteError, TourResult } from "./types";

const integer = (n: unknown, min: number, max: number): n is number =>
  typeof n === "number" && Number.isSafeInteger(n) && n >= min && n <= max;
const id = (s: unknown): s is string => typeof s === "string" && s.length > 0 && s.trim() === s;
const compare = (a: string, b: string): number => a < b ? -1 : a > b ? 1 : 0;

export function planRoute(stops: RouteStop[], startX: number, startY: number, startAt: number): TourResult<RoutePlan, RouteError> {
  if (!integer(startX, -1000, 1000) || !integer(startY, -1000, 1000) || !integer(startAt, 0, 100000) ||
    !Array.isArray(stops) || !Array.from(stops).every(s => s !== null && typeof s === "object" && !Array.isArray(s) && id(s.id) &&
      integer(s.x, -1000, 1000) && integer(s.y, -1000, 1000) && integer(s.opensAt, 0, 100000) &&
      integer(s.closesAt, 0, 100000) && s.opensAt <= s.closesAt && integer(s.serviceMinutes, 0, 1000)))
    return { ok: false, code: "INVALID_INPUT" };
  if (new Set(stops.map(s => s.id)).size !== stops.length) return { ok: false, code: "DUPLICATE_ID" };
  const pending = [...stops];
  const visits: RoutePlan["visits"] = [];
  let x = startX, y = startY, finishAt = startAt, distance = 0;
  while (pending.length > 0) {
    let best = -1, bestStart = Infinity, bestDistance = Infinity;
    pending.forEach((s, i) => {
      const d = Math.abs(s.x - x) + Math.abs(s.y - y);
      const start = Math.max(finishAt + d, s.opensAt);
      if (start + s.serviceMinutes <= s.closesAt &&
        (start < bestStart || (start === bestStart && (d < bestDistance || (d === bestDistance && compare(s.id, pending[best]!.id) < 0))))) {
        best = i;
        bestStart = start;
        bestDistance = d;
      }
    });
    if (best < 0) break;
    const stop = pending.splice(best, 1)[0]!;
    const arrival = finishAt + bestDistance;
    finishAt = bestStart + stop.serviceMinutes;
    distance += bestDistance;
    visits.push({ id: stop.id, arrival, start: bestStart, departure: finishAt });
    x = stop.x; y = stop.y;
  }
  if (finishAt > 1_000_000 || distance > 1_000_000) return { ok: false, code: "LIMIT_EXCEEDED" };
  return { ok: true, value: { visits, skipped: pending.map(s => s.id).sort(compare), finishAt, distance } };
}
