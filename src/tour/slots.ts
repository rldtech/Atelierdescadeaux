import type { DeliveryRequest, DeliveryWindow, SlotError, SlotPlan, TourResult } from "./types";

const integerIn = (value: unknown, min: number, max: number): value is number =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= min && value <= max;
const validId = (value: unknown): value is string =>
  typeof value === "string" && value.length > 0 && value.trim() === value;
const hasDuplicates = (items: { id: string }[]): boolean =>
  new Set(items.map((item) => item.id)).size !== items.length;

export function planSlots(
  windows: DeliveryWindow[], requests: DeliveryRequest[],
): TourResult<SlotPlan, SlotError> {
  if (!Array.isArray(windows) || !Array.isArray(requests)) {
    return { ok: false, code: "INVALID_INPUT" };
  }
  for (const window of windows) {
    if (
      window === null || typeof window !== "object" || !validId(window.id) ||
      !integerIn(window.day, 0, 365) ||
      !integerIn(window.startMinute, 0, 1440) || !integerIn(window.endMinute, 0, 1440) ||
      window.startMinute >= window.endMinute ||
      !integerIn(window.offsetMinutes, -720, 840) || !integerIn(window.capacity, 0, 100)
    ) return { ok: false, code: "INVALID_INPUT" };
  }
  for (const request of requests) {
    if (
      request === null || typeof request !== "object" || !validId(request.id) ||
      !integerIn(request.earliestUtc, -1440, 530_000) ||
      !integerIn(request.latestUtc, -1440, 530_000) ||
      request.earliestUtc >= request.latestUtc ||
      !integerIn(request.durationMinutes, 1, 1440)
    ) return { ok: false, code: "INVALID_INPUT" };
  }
  if (hasDuplicates(windows) || hasDuplicates(requests)) return { ok: false, code: "DUPLICATE_ID" };

  const available = windows.map((window) => ({
    id: window.id,
    start: window.day * 1440 + window.startMinute - window.offsetMinutes,
    end: window.day * 1440 + window.endMinute - window.offsetMinutes,
    capacity: window.capacity,
  }));
  const assignments: SlotPlan["assignments"] = [];
  const unassigned: string[] = [];
  for (const request of requests) {
    let best: (typeof available)[number] | undefined;
    let bestStart = Infinity;
    for (const window of available) {
      const start = Math.max(window.start, request.earliestUtc);
      if (window.capacity === 0 || start + request.durationMinutes > Math.min(window.end, request.latestUtc)) continue;
      if (start < bestStart || (start === bestStart && best !== undefined && window.id < best.id)) {
        best = window;
        bestStart = start;
      }
    }
    if (best === undefined) {
      unassigned.push(request.id);
    } else {
      best.capacity--;
      assignments.push({ requestId: request.id, windowId: best.id, startUtc: bestStart });
    }
  }
  return { ok: true, value: { assignments, unassigned } };
}
