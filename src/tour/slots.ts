import type { DeliveryRequest, DeliveryWindow, SlotError, SlotPlan, TourResult } from "./types";

const integer = (value: unknown, min: number, max: number): value is number =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= min && value <= max;
const id = (value: unknown): value is string =>
  typeof value === "string" && value.length > 0 && value.trim() === value;

export function planSlots(
  windows: DeliveryWindow[], requests: DeliveryRequest[],
): TourResult<SlotPlan, SlotError> {
  if (!Array.isArray(windows) || !Array.isArray(requests)) return { ok: false, code: "INVALID_INPUT" };
  for (const w of windows) {
    if (!w || typeof w !== "object" || Array.isArray(w) || !id(w.id) ||
      !integer(w.day, 0, 365) || !integer(w.startMinute, 0, 1440) ||
      !integer(w.endMinute, 0, 1440) || w.startMinute >= w.endMinute ||
      !integer(w.offsetMinutes, -720, 840) || !integer(w.capacity, 0, 100)) {
      return { ok: false, code: "INVALID_INPUT" };
    }
  }
  for (const r of requests) {
    if (!r || typeof r !== "object" || Array.isArray(r) || !id(r.id) ||
      !integer(r.earliestUtc, -1440, 530000) || !integer(r.latestUtc, -1440, 530000) ||
      r.earliestUtc >= r.latestUtc || !integer(r.durationMinutes, 1, 1440)) {
      return { ok: false, code: "INVALID_INPUT" };
    }
  }
  if (new Set(windows.map(w => w.id)).size !== windows.length ||
    new Set(requests.map(r => r.id)).size !== requests.length) {
    return { ok: false, code: "DUPLICATE_ID" };
  }

  const capacity = windows.map(w => w.capacity);
  const assignments: SlotPlan["assignments"] = [];
  const unassigned: string[] = [];
  for (const request of requests) {
    let chosen = -1;
    let earliest = Infinity;
    for (let i = 0; i < windows.length; i++) {
      const window = windows[i]!;
      if (capacity[i] === 0) continue;
      const start = Math.max(request.earliestUtc, window.day * 1440 + window.startMinute - window.offsetMinutes);
      const end = Math.min(request.latestUtc, window.day * 1440 + window.endMinute - window.offsetMinutes);
      if (start + request.durationMinutes <= end &&
        (start < earliest || (start === earliest && (chosen < 0 || window.id < windows[chosen]!.id)))) {
        chosen = i;
        earliest = start;
      }
    }
    if (chosen < 0) unassigned.push(request.id);
    else {
      capacity[chosen] = capacity[chosen]! - 1;
      assignments.push({ requestId: request.id, windowId: windows[chosen]!.id, startUtc: earliest });
    }
  }
  return { ok: true, value: { assignments, unassigned } };
}
