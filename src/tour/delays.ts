import type { DelayError, DelayEvent, DelayReport, TourResult } from "./types";

const integer = (value: unknown, min: number, max: number): value is number =>
  Number.isSafeInteger(value) && (value as number) >= min && (value as number) <= max;
const id = (value: unknown): value is string =>
  typeof value === "string" && value.length > 0 && value.trim() === value;

export function calculateDelays(events: DelayEvent[], initialMinutes: number): TourResult<DelayReport, DelayError> {
  if (!Array.isArray(events) || !integer(initialMinutes, 0, 1_000_000)) return { ok: false, code: "INVALID_INPUT" };
  const input = Array.from(events);
  if (!input.every(e => e !== null && typeof e === "object" && !Array.isArray(e) && id(e.id) &&
    integer(e.delayMinutes, 0, 1_000_000) && integer(e.recoveredMinutes, 0, 1_000_000))) {
    return { ok: false, code: "INVALID_INPUT" };
  }
  if (new Set(input.map(e => e.id)).size !== input.length) return { ok: false, code: "DUPLICATE_ID" };
  let current = initialMinutes, peak = initialMinutes;
  const result: DelayReport["events"] = [];
  for (const event of input) {
    current = Math.max(0, current + event.delayMinutes - event.recoveredMinutes);
    if (current > 1_000_000_000) return { ok: false, code: "LIMIT_EXCEEDED" };
    peak = Math.max(peak, current);
    result.push({ id: event.id, delayMinutes: current });
  }
  return { ok: true, value: { events: result, finalDelayMinutes: current, peakDelayMinutes: peak } };
}
