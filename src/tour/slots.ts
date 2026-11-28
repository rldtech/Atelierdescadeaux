import type {
  DeliveryRequest,
  DeliveryWindow,
  SlotError,
  SlotPlan,
  TourResult,
} from "./types.js";

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isId = (value: unknown): value is string =>
  typeof value === "string" && value.length > 0 && value.trim() === value;

const isIntegerIn = (value: unknown, min: number, max: number): value is number =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= min && value <= max;

function isWindow(value: unknown): value is DeliveryWindow {
  return isRecord(value)
    && isId(value.id)
    && isIntegerIn(value.day, 0, 365)
    && isIntegerIn(value.startMinute, 0, 1440)
    && isIntegerIn(value.endMinute, 0, 1440)
    && value.startMinute < value.endMinute
    && isIntegerIn(value.offsetMinutes, -720, 840)
    && isIntegerIn(value.capacity, 0, 100);
}

function isRequest(value: unknown): value is DeliveryRequest {
  return isRecord(value)
    && isId(value.id)
    && isIntegerIn(value.earliestUtc, -1440, 530000)
    && isIntegerIn(value.latestUtc, -1440, 530000)
    && value.earliestUtc < value.latestUtc
    && isIntegerIn(value.durationMinutes, 1, 1440);
}

function hasDuplicates(values: { id: string }[]): boolean {
  const ids = new Set<string>();
  for (const value of values) {
    if (ids.has(value.id)) return true;
    ids.add(value.id);
  }
  return false;
}

export function planSlots(
  windows: DeliveryWindow[],
  requests: DeliveryRequest[],
): TourResult<SlotPlan, SlotError> {
  if (!Array.isArray(windows) || !Array.isArray(requests)) {
    return { ok: false, code: "INVALID_INPUT" };
  }
  // Array.every skips holes, so iterate explicitly to validate each entry.
  for (const window of windows) {
    if (!isWindow(window)) return { ok: false, code: "INVALID_INPUT" };
  }
  for (const request of requests) {
    if (!isRequest(request)) return { ok: false, code: "INVALID_INPUT" };
  }
  if (hasDuplicates(windows) || hasDuplicates(requests)) {
    return { ok: false, code: "DUPLICATE_ID" };
  }

  const available = windows.map((window) => ({
    id: window.id,
    start: window.day * 1440 + window.startMinute - window.offsetMinutes,
    end: window.day * 1440 + window.endMinute - window.offsetMinutes,
    capacity: window.capacity,
  }));
  const plan: SlotPlan = { assignments: [], unassigned: [] };
  for (const request of requests) {
    let selected: (typeof available)[number] | undefined;
    let selectedStart = Infinity;
    for (const window of available) {
      if (window.capacity === 0) continue;
      const start = Math.max(window.start, request.earliestUtc);
      const end = Math.min(window.end, request.latestUtc);
      if (start + request.durationMinutes > end) continue;
      if (start < selectedStart || (start === selectedStart && selected && window.id < selected.id)) {
        selected = window;
        selectedStart = start;
      }
    }
    if (selected) {
      selected.capacity--;
      plan.assignments.push({ requestId: request.id, windowId: selected.id, startUtc: selectedStart });
    } else {
      plan.unassigned.push(request.id);
    }
  }
  return { ok: true, value: plan };
}
