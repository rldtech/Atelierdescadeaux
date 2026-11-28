import type { RouteError, RoutePlan, RouteStop, TourResult } from "./types";

const id = (v: unknown): v is string => typeof v === "string" && v.length > 0 && v.trim() === v;
const integer = (v: unknown, min: number, max: number): v is number =>
  typeof v === "number" && Number.isSafeInteger(v) && v >= min && v <= max;
const object = (v: unknown): v is Record<string, unknown> => v !== null && typeof v === "object" && !Array.isArray(v);
const compare = (a: string, b: string): number => a < b ? -1 : a > b ? 1 : 0;

export function planRoute(stops: RouteStop[], startX: number, startY: number, startAt: number): TourResult<RoutePlan, RouteError> {
  try {
    if (!Array.isArray(stops) || !integer(startX, -1000, 1000) || !integer(startY, -1000, 1000) ||
        !integer(startAt, 0, 100000)) return { ok: false, code: "INVALID_INPUT" };
    for (const s of stops) {
      if (!object(s) || !id(s.id) || !integer(s.x, -1000, 1000) || !integer(s.y, -1000, 1000) ||
          !integer(s.serviceMinutes, 0, 1000) || !integer(s.opensAt, 0, 100000) ||
          !integer(s.closesAt, 0, 100000) || s.opensAt > s.closesAt)
        return { ok: false, code: "INVALID_INPUT" };
    }
    if (new Set(stops.map(s => s.id)).size !== stops.length) return { ok: false, code: "DUPLICATE_ID" };
    const remaining = stops.slice();
    const visits: RoutePlan["visits"] = [];
    let x = startX, y = startY, time = startAt, distance = 0;
    while (remaining.length) {
      let best = -1, bestStart = Infinity, bestDistance = Infinity, bestArrival = 0;
      for (let i = 0; i < remaining.length; i++) {
        const s = remaining[i]!, d = Math.abs(x - s.x) + Math.abs(y - s.y);
        const arrival = time + d, start = Math.max(arrival, s.opensAt);
        if (start + s.serviceMinutes > s.closesAt) continue;
        if (start < bestStart || (start === bestStart && (d < bestDistance ||
          (d === bestDistance && best >= 0 && compare(s.id, remaining[best]!.id) < 0)))) {
          best = i; bestStart = start; bestDistance = d; bestArrival = arrival;
        }
      }
      if (best < 0) break;
      const s = remaining.splice(best, 1)[0]!;
      time = bestStart + s.serviceMinutes;
      distance += bestDistance;
      visits.push({ id: s.id, arrival: bestArrival, start: bestStart, departure: time });
      x = s.x; y = s.y;
    }
    if (time > 1000000 || distance > 1000000) return { ok: false, code: "LIMIT_EXCEEDED" };
    return { ok: true, value: { visits, skipped: remaining.map(s => s.id).sort(compare), finishAt: time, distance } };
  } catch {
    return { ok: false, code: "INVALID_INPUT" };
  }
}
