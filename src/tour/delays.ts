import type { DelayEvent, DelayReport, DelayError, TourResult } from "./types";
const integer = (n: unknown, min: number, max: number) => typeof n === "number" && Number.isSafeInteger(n) && n >= min && n <= max;
const id = (s: unknown) => typeof s === "string" && s.length > 0 && s.trim() === s;
export function calculateDelays(events: DelayEvent[], initialMinutes: number): TourResult<DelayReport, DelayError> {
  if (!integer(initialMinutes, 0, 1000000) || !Array.isArray(events) || !Array.from(events).every(e => e !== null && typeof e === "object" && !Array.isArray(e) && id(e.id) && integer(e.delayMinutes, 0, 1000000) && integer(e.recoveredMinutes, 0, 1000000))) return { ok: false, code: "INVALID_INPUT" };
  if (new Set(events.map(e => e.id)).size !== events.length) return { ok: false, code: "DUPLICATE_ID" };
  let delay = initialMinutes, peakDelayMinutes = delay;
  const result: DelayReport["events"] = [];
  for (const event of events) {
    delay = Math.max(0, delay + event.delayMinutes - event.recoveredMinutes);
    if (delay > 1000000000) return { ok: false, code: "LIMIT_EXCEEDED" };
    peakDelayMinutes = Math.max(peakDelayMinutes, delay);
    result.push({ id: event.id, delayMinutes: delay });
  }
  return { ok: true, value: { events: result, finalDelayMinutes: delay, peakDelayMinutes } };
}
