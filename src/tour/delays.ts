import type { DelayEvent, DelayReport, DelayError, TourResult } from "./types";

const id = (v: unknown): v is string => typeof v === "string" && v.length > 0 && v.trim() === v;
const int = (v: unknown, min: number, max: number): v is number => Number.isSafeInteger(v) && (v as number) >= min && (v as number) <= max;

export function calculateDelays(events: DelayEvent[], initialMinutes: number): TourResult<DelayReport, DelayError> {
  if (!int(initialMinutes, 0, 1000000) || !Array.isArray(events) || !Array.from(events).every(e => e !== null && typeof e === "object" && id(e.id) && int(e.delayMinutes, 0, 1000000) && int(e.recoveredMinutes, 0, 1000000))) return { ok: false, code: "INVALID_INPUT" };
  if (new Set(events.map(e => e.id)).size !== events.length) return { ok: false, code: "DUPLICATE_ID" };
  let finalDelayMinutes = initialMinutes, peakDelayMinutes = initialMinutes;
  const result: DelayReport["events"] = [];
  for (const e of events) {
    finalDelayMinutes = Math.max(0, finalDelayMinutes + e.delayMinutes - e.recoveredMinutes);
    if (finalDelayMinutes > 1000000000) return { ok: false, code: "LIMIT_EXCEEDED" };
    peakDelayMinutes = Math.max(peakDelayMinutes, finalDelayMinutes);
    result.push({ id: e.id, delayMinutes: finalDelayMinutes });
  }
  return { ok: true, value: { events: result, finalDelayMinutes, peakDelayMinutes } };
}
