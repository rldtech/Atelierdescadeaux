import type { RouteStop, RoutePlan, RouteError, TourResult } from "./types";
const id = (v: unknown): v is string => typeof v === "string" && v.length > 0 && v.trim() === v;
const num = (v: unknown, min: number, max: number): v is number => typeof v === "number" && Number.isSafeInteger(v) && v >= min && v <= max;
const cmp = (a: string, b: string) => a < b ? -1 : a > b ? 1 : 0;
export function planRoute(stops: RouteStop[], startX: number, startY: number, startAt: number): TourResult<RoutePlan, RouteError> {
  if (!Array.isArray(stops) || !num(startX, -1000, 1000) || !num(startY, -1000, 1000) || !num(startAt, 0, 100000) || !Array.from(stops).every(s => s != null && typeof s === "object" && !Array.isArray(s) && id(s.id) && num(s.x, -1000, 1000) && num(s.y, -1000, 1000) && num(s.serviceMinutes, 0, 1000) && num(s.opensAt, 0, 100000) && num(s.closesAt, 0, 100000) && s.opensAt <= s.closesAt)) return { ok: false, code: "INVALID_INPUT" };
  if (new Set(stops.map(s => s.id)).size !== stops.length) return { ok: false, code: "DUPLICATE_ID" };
  let x = startX, y = startY, finishAt = startAt, distance = 0;
  const remaining = [...stops], visits: RoutePlan["visits"] = [];
  while (remaining.length) {
    const choices = remaining.map(s => { const d = Math.abs(x - s.x) + Math.abs(y - s.y), arrival = finishAt + d, start = Math.max(arrival, s.opensAt); return { s, d, arrival, start, departure: start + s.serviceMinutes }; }).filter(c => c.departure <= c.s.closesAt).sort((a, b) => a.start - b.start || a.d - b.d || cmp(a.s.id, b.s.id));
    const c = choices[0];
    if (!c) break;
    visits.push({ id: c.s.id, arrival: c.arrival, start: c.start, departure: c.departure }); distance += c.d; finishAt = c.departure; x = c.s.x; y = c.s.y; remaining.splice(remaining.indexOf(c.s), 1);
  }
  if (finishAt > 1000000 || distance > 1000000) return { ok: false, code: "LIMIT_EXCEEDED" };
  return { ok: true, value: { visits, skipped: remaining.map(s => s.id).sort(cmp), finishAt, distance } };
}
