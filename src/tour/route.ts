import type { RouteStop, RoutePlan, RouteError, TourResult } from "./types";

const integer = (n: unknown, min: number, max: number): n is number =>
  Number.isSafeInteger(n) && (n as number) >= min && (n as number) <= max;
const id = (s: unknown): s is string => typeof s === "string" && s.length > 0 && s.trim() === s;
const cmp = (a: string, b: string) => a < b ? -1 : a > b ? 1 : 0;

export function planRoute(stops: RouteStop[], startX: number, startY: number, startAt: number): TourResult<RoutePlan, RouteError> {
  if (!Array.isArray(stops) || !integer(startX, -1000, 1000) || !integer(startY, -1000, 1000) || !integer(startAt, 0, 100_000)) return { ok: false, code: "INVALID_INPUT" };
  for (const stop of stops) {
    if (!stop || typeof stop !== "object" || Array.isArray(stop) || !id(stop.id) ||
      !integer(stop.x, -1000, 1000) || !integer(stop.y, -1000, 1000) ||
      !integer(stop.opensAt, 0, 100_000) || !integer(stop.closesAt, 0, 100_000) ||
      stop.opensAt > stop.closesAt || !integer(stop.serviceMinutes, 0, 1000)) return { ok: false, code: "INVALID_INPUT" };
  }
  if (new Set(stops.map(s => s.id)).size !== stops.length) return { ok: false, code: "DUPLICATE_ID" };
  const remaining = [...stops];
  const visits: RoutePlan["visits"] = [];
  let x = startX, y = startY, finishAt = startAt, distance = 0;
  while (remaining.length) {
    const candidates = remaining.map(stop => {
      const travel = Math.abs(stop.x - x) + Math.abs(stop.y - y);
      const arrival = finishAt + travel;
      const start = Math.max(arrival, stop.opensAt);
      return { stop, travel, arrival, start, departure: start + stop.serviceMinutes };
    }).filter(candidate => candidate.departure <= candidate.stop.closesAt)
      .sort((a, b) => a.start - b.start || a.travel - b.travel || cmp(a.stop.id, b.stop.id));
    const chosen = candidates[0];
    if (!chosen) break;
    visits.push({ id: chosen.stop.id, arrival: chosen.arrival, start: chosen.start, departure: chosen.departure });
    remaining.splice(remaining.indexOf(chosen.stop), 1);
    x = chosen.stop.x; y = chosen.stop.y; finishAt = chosen.departure; distance += chosen.travel;
  }
  if (finishAt > 1_000_000 || distance > 1_000_000) return { ok: false, code: "LIMIT_EXCEEDED" };
  return { ok: true, value: { visits, skipped: remaining.map(s => s.id).sort(cmp), finishAt, distance } };
}
