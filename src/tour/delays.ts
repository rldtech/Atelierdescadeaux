import type { DelayEvent, DelayReport, DelayError, TourResult } from "./types";
const id = (v: unknown): v is string => typeof v === "string" && v.length > 0 && v.trim() === v;
const num = (v: unknown, min: number, max: number): v is number => typeof v === "number" && Number.isSafeInteger(v) && v >= min && v <= max;
export function calculateDelays(events: DelayEvent[], initialMinutes: number): TourResult<DelayReport, DelayError> {
  if (!Array.isArray(events) || !num(initialMinutes, 0, 1000000) || !Array.from(events).every(e => e != null && typeof e === "object" && !Array.isArray(e) && id(e.id) && num(e.delayMinutes, 0, 1000000) && num(e.recoveredMinutes, 0, 1000000))) return { ok: false, code: "INVALID_INPUT" };
  if (new Set(events.map(e => e.id)).size !== events.length) return { ok: false, code: "DUPLICATE_ID" };
  let finalDelayMinutes = initialMinutes, peakDelayMinutes = initialMinutes;
  const lines = events.map(e => { finalDelayMinutes = Math.max(0, finalDelayMinutes + e.delayMinutes - e.recoveredMinutes); peakDelayMinutes = Math.max(peakDelayMinutes, finalDelayMinutes); return { id: e.id, delayMinutes: finalDelayMinutes }; });
  return peakDelayMinutes > 1000000000 ? { ok: false, code: "LIMIT_EXCEEDED" } : { ok: true, value: { events: lines, finalDelayMinutes, peakDelayMinutes } };
}
