import type { DeliveryWindow, DeliveryRequest, SlotPlan, SlotError, TourResult } from "./types";
const id = (v: unknown): v is string => typeof v === "string" && v.length > 0 && v.trim() === v;
const num = (v: unknown, min: number, max: number): v is number => typeof v === "number" && Number.isSafeInteger(v) && v >= min && v <= max;
const cmp = (a: string, b: string) => a < b ? -1 : a > b ? 1 : 0;
export function planSlots(windows: DeliveryWindow[], requests: DeliveryRequest[]): TourResult<SlotPlan, SlotError> {
  if (!Array.isArray(windows) || !Array.isArray(requests) || !Array.from(windows).every(w => w != null && typeof w === "object" && !Array.isArray(w) && id(w.id) && num(w.day, 0, 365) && num(w.startMinute, 0, 1440) && num(w.endMinute, 0, 1440) && w.startMinute < w.endMinute && num(w.offsetMinutes, -720, 840) && num(w.capacity, 0, 100)) || !Array.from(requests).every(r => r != null && typeof r === "object" && !Array.isArray(r) && id(r.id) && num(r.earliestUtc, -1440, 530000) && num(r.latestUtc, -1440, 530000) && r.earliestUtc < r.latestUtc && num(r.durationMinutes, 1, 1440))) return { ok: false, code: "INVALID_INPUT" };
  if (new Set(windows.map(w => w.id)).size !== windows.length || new Set(requests.map(r => r.id)).size !== requests.length) return { ok: false, code: "DUPLICATE_ID" };
  const remaining = new Map(windows.map(w => [w.id, w.capacity]));
  const assignments: SlotPlan["assignments"] = [], unassigned: string[] = [];
  for (const r of requests) {
    const choices = windows.filter(w => (remaining.get(w.id) ?? 0) > 0).map(w => ({ w, start: Math.max(r.earliestUtc, w.day * 1440 + w.startMinute - w.offsetMinutes), end: Math.min(r.latestUtc, w.day * 1440 + w.endMinute - w.offsetMinutes) })).filter(c => c.start + r.durationMinutes <= c.end).sort((a, b) => a.start - b.start || cmp(a.w.id, b.w.id));
    const choice = choices[0];
    if (!choice) unassigned.push(r.id);
    else { assignments.push({ requestId: r.id, windowId: choice.w.id, startUtc: choice.start }); remaining.set(choice.w.id, (remaining.get(choice.w.id) ?? 0) - 1); }
  }
  return { ok: true, value: { assignments, unassigned } };
}
