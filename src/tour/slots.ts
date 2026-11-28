import type { DeliveryWindow, DeliveryRequest, SlotPlan, SlotError, TourResult } from "./types";

const integer = (n: unknown, min: number, max: number): n is number =>
  typeof n === "number" && Number.isSafeInteger(n) && n >= min && n <= max;
const id = (s: unknown): s is string => typeof s === "string" && s.length > 0 && s.trim() === s;
const compare = (a: string, b: string): number => a < b ? -1 : a > b ? 1 : 0;

export function planSlots(windows: DeliveryWindow[], requests: DeliveryRequest[]): TourResult<SlotPlan, SlotError> {
  if (!Array.isArray(windows) || !Array.isArray(requests)) return { ok: false, code: "INVALID_INPUT" };
  for (const w of windows) {
    if (!w || typeof w !== "object" || Array.isArray(w) || !id(w.id) ||
        !integer(w.day, 0, 365) || !integer(w.startMinute, 0, 1440) || !integer(w.endMinute, 0, 1440) ||
        w.startMinute >= w.endMinute || !integer(w.offsetMinutes, -720, 840) || !integer(w.capacity, 0, 100)) {
      return { ok: false, code: "INVALID_INPUT" };
    }
  }
  for (const r of requests) {
    if (!r || typeof r !== "object" || Array.isArray(r) || !id(r.id) ||
        !integer(r.earliestUtc, -1440, 530_000) || !integer(r.latestUtc, -1440, 530_000) ||
        r.earliestUtc >= r.latestUtc || !integer(r.durationMinutes, 1, 1440)) {
      return { ok: false, code: "INVALID_INPUT" };
    }
  }
  if (new Set(windows.map(w => w.id)).size !== windows.length || new Set(requests.map(r => r.id)).size !== requests.length)
    return { ok: false, code: "DUPLICATE_ID" };
  const available = windows.map(w => ({ ...w, remaining: w.capacity, start: w.day * 1440 + w.startMinute - w.offsetMinutes, end: w.day * 1440 + w.endMinute - w.offsetMinutes }));
  const assignments: SlotPlan["assignments"] = [];
  const unassigned: string[] = [];
  for (const r of requests) {
    let best: typeof available[number] | undefined;
    let bestStart = Infinity;
    for (const w of available) {
      const start = Math.max(w.start, r.earliestUtc);
      if (w.remaining > 0 && start + r.durationMinutes <= Math.min(w.end, r.latestUtc) &&
          (start < bestStart || (start === bestStart && best && compare(w.id, best.id) < 0))) {
        best = w;
        bestStart = start;
      }
    }
    if (best) {
      best.remaining--;
      assignments.push({ requestId: r.id, windowId: best.id, startUtc: bestStart });
    } else unassigned.push(r.id);
  }
  return { ok: true, value: { assignments, unassigned } };
}
