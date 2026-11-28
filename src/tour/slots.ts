import type { DeliveryRequest, DeliveryWindow, SlotError, SlotPlan, TourResult } from "./types";

const isId = (value: unknown): value is string =>
  typeof value === "string" && value.length > 0 && value.trim() === value;
const isInteger = (value: unknown, min: number, max: number): value is number =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= min && value <= max;

export function planSlots(
  windows: DeliveryWindow[], requests: DeliveryRequest[],
): TourResult<SlotPlan, SlotError> {
  if (!Array.isArray(windows) || !Array.isArray(requests)) {
    return { ok: false, code: "INVALID_INPUT" };
  }
  for (const window of windows) {
    if (
      !window || typeof window !== "object" || Array.isArray(window) || !isId(window.id) ||
      !isInteger(window.day, 0, 365) ||
      !isInteger(window.startMinute, 0, 1440) || !isInteger(window.endMinute, 0, 1440) ||
      window.startMinute >= window.endMinute ||
      !isInteger(window.offsetMinutes, -720, 840) || !isInteger(window.capacity, 0, 100)
    ) return { ok: false, code: "INVALID_INPUT" };
  }
  for (const request of requests) {
    if (
      !request || typeof request !== "object" || Array.isArray(request) || !isId(request.id) ||
      !isInteger(request.earliestUtc, -1440, 530_000) ||
      !isInteger(request.latestUtc, -1440, 530_000) ||
      request.earliestUtc >= request.latestUtc ||
      !isInteger(request.durationMinutes, 1, 1440)
    ) return { ok: false, code: "INVALID_INPUT" };
  }
  if (
    new Set(windows.map((window) => window.id)).size !== windows.length ||
    new Set(requests.map((request) => request.id)).size !== requests.length
  ) return { ok: false, code: "DUPLICATE_ID" };

  const available = windows.map((window) => ({
    id: window.id,
    start: window.day * 1440 + window.startMinute - window.offsetMinutes,
    end: window.day * 1440 + window.endMinute - window.offsetMinutes,
    remaining: window.capacity,
  }));
  const assignments: SlotPlan["assignments"] = [];
  const unassigned: string[] = [];
  for (const request of requests) {
    let best: typeof available[number] | undefined;
    let bestStart = 0;
    for (const window of available) {
      const start = Math.max(window.start, request.earliestUtc);
      if (window.remaining === 0 || start + request.durationMinutes > Math.min(window.end, request.latestUtc)) continue;
      if (!best || start < bestStart || (start === bestStart && window.id < best.id)) {
        best = window;
        bestStart = start;
      }
    }
    if (best) {
      best.remaining--;
      assignments.push({ requestId: request.id, windowId: best.id, startUtc: bestStart });
    } else {
      unassigned.push(request.id);
    }
  }
  return { ok: true, value: { assignments, unassigned } };
}
