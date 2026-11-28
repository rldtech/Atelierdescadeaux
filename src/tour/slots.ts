import type { DeliveryWindow, DeliveryRequest, SlotPlan, SlotError, TourResult } from "./types";

const integer = (n: unknown, min: number, max: number): n is number =>
  typeof n === "number" && Number.isSafeInteger(n) && n >= min && n <= max;
const id = (s: unknown): s is string => typeof s === "string" && s.length > 0 && s.trim() === s;
const compare = (a: string, b: string): number => a < b ? -1 : a > b ? 1 : 0;

export function planSlots(windows: DeliveryWindow[], requests: DeliveryRequest[]): TourResult<SlotPlan, SlotError> {
  if (!Array.isArray(windows) || !Array.isArray(requests) ||
    !Array.from(windows).every(w => w !== null && typeof w === "object" && !Array.isArray(w) && id(w.id) &&
      integer(w.day, 0, 365) && integer(w.startMinute, 0, 1440) && integer(w.endMinute, 0, 1440) &&
      w.startMinute < w.endMinute && integer(w.offsetMinutes, -720, 840) && integer(w.capacity, 0, 100)) ||
    !Array.from(requests).every(r => r !== null && typeof r === "object" && !Array.isArray(r) && id(r.id) &&
      integer(r.earliestUtc, -1440, 530000) && integer(r.latestUtc, -1440, 530000) &&
      r.earliestUtc < r.latestUtc && integer(r.durationMinutes, 1, 1440))) return { ok: false, code: "INVALID_INPUT" };
  if (new Set(windows.map(w => w.id)).size !== windows.length || new Set(requests.map(r => r.id)).size !== requests.length)
    return { ok: false, code: "DUPLICATE_ID" };
  const remaining = windows.map(w => w.capacity);
  const assignments: SlotPlan["assignments"] = [];
  const unassigned: string[] = [];
  for (const r of requests) {
    let best = -1;
    let bestStart = Infinity;
    windows.forEach((w, i) => {
      const start = Math.max(r.earliestUtc, w.day * 1440 + w.startMinute - w.offsetMinutes);
      const end = Math.min(r.latestUtc, w.day * 1440 + w.endMinute - w.offsetMinutes);
      if (remaining[i]! > 0 && start + r.durationMinutes <= end &&
        (start < bestStart || (start === bestStart && compare(w.id, windows[best]!.id) < 0))) {
        best = i;
        bestStart = start;
      }
    });
    if (best < 0) unassigned.push(r.id);
    else {
      remaining[best] = remaining[best]! - 1;
      assignments.push({ requestId: r.id, windowId: windows[best]!.id, startUtc: bestStart });
    }
  }
  return { ok: true, value: { assignments, unassigned } };
}
