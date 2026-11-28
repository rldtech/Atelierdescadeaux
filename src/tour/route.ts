import type { RouteStop, RoutePlan, RouteError, TourResult } from "./types";

const id = (v: unknown): v is string => typeof v === "string" && v.length > 0 && v.trim() === v;
const int = (v: unknown, min: number, max: number): v is number => Number.isSafeInteger(v) && (v as number) >= min && (v as number) <= max;
const cmp = (a: string, b: string) => a < b ? -1 : a > b ? 1 : 0;

export function planRoute(stops: RouteStop[], startX: number, startY: number, startAt: number): TourResult<RoutePlan, RouteError> {
  if (!int(startX, -1000, 1000) || !int(startY, -1000, 1000) || !int(startAt, 0, 100000) || !Array.isArray(stops) || !Array.from(stops).every(s => s !== null && typeof s === "object" && id(s.id) && int(s.x, -1000, 1000) && int(s.y, -1000, 1000) && int(s.serviceMinutes, 0, 1000) && int(s.opensAt, 0, 100000) && int(s.closesAt, 0, 100000) && s.opensAt <= s.closesAt)) return { ok: false, code: "INVALID_INPUT" };
  if (new Set(stops.map(s => s.id)).size !== stops.length) return { ok: false, code: "DUPLICATE_ID" };
  const remaining = [...stops], visits: RoutePlan["visits"] = [];
  let x = startX, y = startY, finishAt = startAt, distance = 0;
  while (remaining.length) {
    const candidates = remaining.map(s => {
      const dist = Math.abs(x - s.x) + Math.abs(y - s.y), arrival = finishAt + Math.abs(x - s.x) + Math.abs(y - s.y);
      const start = Math.max(arrival, s.opensAt);
      return { s, dist, arrival, start, departure: start + s.serviceMinutes };
    }).filter(c => c.departure <= c.s.closesAt).sort((a, b) => a.start - b.start || a.dist - b.dist || cmp(a.s.id, b.s.id));
    const chosen = candidates[0];
    if (!chosen) break;
    visits.push({ id: chosen.s.id, arrival: chosen.arrival, start: chosen.start, departure: chosen.departure });
    remaining.splice(remaining.indexOf(chosen.s), 1);
    x = chosen.s.x; y = chosen.s.y; finishAt = chosen.departure; distance += chosen.dist;
  }
  if (finishAt > 1000000 || distance > 1000000) return { ok: false, code: "LIMIT_EXCEEDED" };
  return { ok: true, value: { visits, skipped: remaining.map(s => s.id).sort(cmp), finishAt, distance } };
}
