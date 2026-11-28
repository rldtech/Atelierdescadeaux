import type { DeliveryWindow, DeliveryRequest, SlotPlan, SlotError, TourResult } from "./types";

const id = (v: unknown): v is string => typeof v === "string" && v.length > 0 && v.trim() === v;
const int = (v: unknown, min: number, max: number): v is number => Number.isSafeInteger(v) && (v as number) >= min && (v as number) <= max;
const cmp = (a: string, b: string) => a < b ? -1 : a > b ? 1 : 0;

export function planSlots(windows: DeliveryWindow[], requests: DeliveryRequest[]): TourResult<SlotPlan, SlotError> {
  if (!Array.isArray(windows) || !Array.isArray(requests) || !Array.from(windows).every(w => w !== null && typeof w === "object" && id(w.id) && int(w.day, 0, 365) && int(w.startMinute, 0, 1440) && int(w.endMinute, 0, 1440) && w.startMinute < w.endMinute && int(w.offsetMinutes, -720, 840) && int(w.capacity, 0, 100)) || !Array.from(requests).every(r => r !== null && typeof r === "object" && id(r.id) && int(r.earliestUtc, -1440, 530000) && int(r.latestUtc, -1440, 530000) && r.earliestUtc < r.latestUtc && int(r.durationMinutes, 1, 1440))) return { ok: false, code: "INVALID_INPUT" };
  if (new Set(windows.map(w => w.id)).size !== windows.length || new Set(requests.map(r => r.id)).size !== requests.length) return { ok: false, code: "DUPLICATE_ID" };
  const available = windows.map(w => ({ ...w, remaining: w.capacity, start: w.day * 1440 + w.startMinute - w.offsetMinutes, end: w.day * 1440 + w.endMinute - w.offsetMinutes }));
  const assignments: SlotPlan["assignments"] = [], unassigned: string[] = [];
  for (const r of requests) {
    const candidates = available.filter(w => w.remaining > 0 && Math.max(w.start, r.earliestUtc) + r.durationMinutes <= Math.min(w.end, r.latestUtc));
    candidates.sort((a, b) => Math.max(a.start, r.earliestUtc) - Math.max(b.start, r.earliestUtc) || cmp(a.id, b.id));
    const chosen = candidates[0];
    if (!chosen) unassigned.push(r.id);
    else { chosen.remaining--; assignments.push({ requestId: r.id, windowId: chosen.id, startUtc: Math.max(chosen.start, r.earliestUtc) }); }
  }
  return { ok: true, value: { assignments, unassigned } };
}
