import type { RouteStop, RoutePlan, RouteError, TourResult } from "./types";
const integer = (n: unknown, min: number, max: number) => typeof n === "number" && Number.isSafeInteger(n) && n >= min && n <= max;
const id = (s: unknown) => typeof s === "string" && s.length > 0 && s.trim() === s;
const cmp = (a: string, b: string) => a < b ? -1 : a > b ? 1 : 0;
export function planRoute(stops: RouteStop[], startX: number, startY: number, startAt: number): TourResult<RoutePlan, RouteError> {
  if (!integer(startX, -1000, 1000) || !integer(startY, -1000, 1000) || !integer(startAt, 0, 100000) || !Array.isArray(stops) || !Array.from(stops).every(s => s !== null && typeof s === "object" && !Array.isArray(s) && id(s.id) && integer(s.x, -1000, 1000) && integer(s.y, -1000, 1000) && integer(s.opensAt, 0, 100000) && integer(s.closesAt, 0, 100000) && s.opensAt <= s.closesAt && integer(s.serviceMinutes, 0, 1000))) return { ok: false, code: "INVALID_INPUT" };
  if (new Set(stops.map(s => s.id)).size !== stops.length) return { ok: false, code: "DUPLICATE_ID" };
  const remaining = [...stops], visits: RoutePlan["visits"] = [];
  let x = startX, y = startY, finishAt = startAt, distance = 0;
  while (remaining.length) {
    const candidates = remaining.map(s => { const d = Math.abs(s.x - x) + Math.abs(s.y - y), arrival = finishAt + d, start = Math.max(arrival, s.opensAt); return { s, d, arrival, start, departure: start + s.serviceMinutes }; }).filter(c => c.departure <= c.s.closesAt);
    candidates.sort((a, b) => a.start - b.start || a.d - b.d || cmp(a.s.id, b.s.id));
    const c = candidates[0];
    if (!c) break;
    visits.push({ id: c.s.id, arrival: c.arrival, start: c.start, departure: c.departure });
    x = c.s.x; y = c.s.y; finishAt = c.departure; distance += c.d;
    remaining.splice(remaining.indexOf(c.s), 1);
  }
  return finishAt > 1000000 || distance > 1000000 ? { ok: false, code: "LIMIT_EXCEEDED" } : { ok: true, value: { visits, skipped: remaining.map(s => s.id).sort(cmp), finishAt, distance } };
}
