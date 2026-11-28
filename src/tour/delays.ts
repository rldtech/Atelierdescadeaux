import type { DelayEvent, DelayReport, DelayError, TourResult } from "./types";

const integer = (n: unknown, min: number, max: number): n is number =>
  typeof n === "number" && Number.isSafeInteger(n) && n >= min && n <= max;
const id = (s: unknown): s is string => typeof s === "string" && s.length > 0 && s.trim() === s;

export function calculateDelays(events: DelayEvent[], initialMinutes: number): TourResult<DelayReport, DelayError> {
  if (!Array.isArray(events) || !integer(initialMinutes, 0, 1_000_000)) return { ok: false, code: "INVALID_INPUT" };
  for (const event of events) {
    if (!event || typeof event !== "object" || Array.isArray(event) || !id(event.id) ||
        !integer(event.delayMinutes, 0, 1_000_000) || !integer(event.recoveredMinutes, 0, 1_000_000))
      return { ok: false, code: "INVALID_INPUT" };
  }
  if (new Set(events.map(e => e.id)).size !== events.length) return { ok: false, code: "DUPLICATE_ID" };
  let current = initialMinutes;
  let peakDelayMinutes = current;
  const result: DelayReport["events"] = [];
  for (const event of events) {
    current = Math.max(0, current + event.delayMinutes - event.recoveredMinutes);
    if (current > 1_000_000_000) return { ok: false, code: "LIMIT_EXCEEDED" };
    peakDelayMinutes = Math.max(peakDelayMinutes, current);
    result.push({ id: event.id, delayMinutes: current });
  }
  return { ok: true, value: { events: result, finalDelayMinutes: current, peakDelayMinutes } };
}
