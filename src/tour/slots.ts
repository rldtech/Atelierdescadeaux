import type { DeliveryRequest, DeliveryWindow, SlotError, SlotPlan, TourResult } from "./types";

const integerIn = (value: unknown, min: number, max: number): value is number =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= min && value <= max;
const validId = (value: unknown): value is string =>
  typeof value === "string" && value.length > 0 && value.trim() === value;

export function planSlots(
  windows: DeliveryWindow[], requests: DeliveryRequest[],
): TourResult<SlotPlan, SlotError> {
  if (!Array.isArray(windows) || !Array.isArray(requests)) {
    return { ok: false, code: "INVALID_INPUT" };
  }
  for (const window of windows) {
    if (!window || typeof window !== "object" || Array.isArray(window) || !validId(window.id) ||
      !integerIn(window.day, 0, 365) || !integerIn(window.startMinute, 0, 1440) ||
      !integerIn(window.endMinute, 0, 1440) || window.startMinute >= window.endMinute ||
      !integerIn(window.offsetMinutes, -720, 840) || !integerIn(window.capacity, 0, 100)) {
      return { ok: false, code: "INVALID_INPUT" };
    }
  }
  for (const request of requests) {
    if (!request || typeof request !== "object" || Array.isArray(request) || !validId(request.id) ||
      !integerIn(request.earliestUtc, -1440, 530_000) ||
      !integerIn(request.latestUtc, -1440, 530_000) ||
      request.earliestUtc >= request.latestUtc ||
      !integerIn(request.durationMinutes, 1, 1440)) {
      return { ok: false, code: "INVALID_INPUT" };
    }
  }
  for (const entries of [windows, requests]) {
    const ids = new Set<string>();
    for (const entry of entries) {
      if (ids.has(entry.id)) return { ok: false, code: "DUPLICATE_ID" };
      ids.add(entry.id);
    }
  }
  const remaining = windows.map(window => window.capacity);
  const assignments: SlotPlan["assignments"] = [];
  const unassigned: string[] = [];
  for (const request of requests) {
    let chosen = -1;
    let earliest = Infinity;
    for (let i = 0; i < windows.length; i++) {
      if (remaining[i] === 0) continue;
      const window = windows[i]!;
      const start = Math.max(request.earliestUtc, window.day * 1440 + window.startMinute - window.offsetMinutes);
      const end = Math.min(request.latestUtc, window.day * 1440 + window.endMinute - window.offsetMinutes);
      if (start + request.durationMinutes > end) continue;
      if (chosen === -1 || start < earliest || (start === earliest && window.id < windows[chosen]!.id)) {
        chosen = i;
        earliest = start;
      }
    }
    if (chosen === -1) {
      unassigned.push(request.id);
    } else {
      remaining[chosen] = remaining[chosen]! - 1;
      assignments.push({ requestId: request.id, windowId: windows[chosen]!.id, startUtc: earliest });
    }
  }
  return { ok: true, value: { assignments, unassigned } };
}
