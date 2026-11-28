import type { DeliveryRequest, DeliveryWindow, SlotError, SlotPlan, TourResult } from "./types";

const integer = (value: unknown, min: number, max: number): value is number =>
  Number.isSafeInteger(value) && (value as number) >= min && (value as number) <= max;
const id = (value: unknown): value is string =>
  typeof value === "string" && value.length > 0 && value.trim() === value;
const compare = (a: string, b: string): number => a < b ? -1 : a > b ? 1 : 0;

export function planSlots(windows: DeliveryWindow[], requests: DeliveryRequest[]): TourResult<SlotPlan, SlotError> {
  if (!Array.isArray(windows) || !Array.isArray(requests)) return { ok: false, code: "INVALID_INPUT" };
  const ws = Array.from(windows), rs = Array.from(requests);
  if (!ws.every(w => w !== null && typeof w === "object" && !Array.isArray(w) && id(w.id) &&
    integer(w.day, 0, 365) && integer(w.startMinute, 0, 1440) && integer(w.endMinute, 0, 1440) &&
    w.startMinute < w.endMinute && integer(w.offsetMinutes, -720, 840) && integer(w.capacity, 0, 100)) ||
    !rs.every(r => r !== null && typeof r === "object" && !Array.isArray(r) && id(r.id) &&
      integer(r.earliestUtc, -1440, 530_000) && integer(r.latestUtc, -1440, 530_000) &&
      r.earliestUtc < r.latestUtc && integer(r.durationMinutes, 1, 1440))) {
    return { ok: false, code: "INVALID_INPUT" };
  }
  if (new Set(ws.map(w => w.id)).size !== ws.length || new Set(rs.map(r => r.id)).size !== rs.length) {
    return { ok: false, code: "DUPLICATE_ID" };
  }
  const available = ws.map(w => ({ ...w, remaining: w.capacity }));
  const assignments: SlotPlan["assignments"] = [], unassigned: string[] = [];
  for (const request of rs) {
    const candidates = available.flatMap(w => {
      const start = Math.max(request.earliestUtc, w.day * 1440 + w.startMinute - w.offsetMinutes);
      const end = Math.min(request.latestUtc, w.day * 1440 + w.endMinute - w.offsetMinutes);
      return w.remaining > 0 && start + request.durationMinutes <= end ? [{ window: w, start }] : [];
    }).sort((a, b) => a.start - b.start || compare(a.window.id, b.window.id));
    const selected = candidates[0];
    if (!selected) unassigned.push(request.id);
    else {
      selected.window.remaining--;
      assignments.push({ requestId: request.id, windowId: selected.window.id, startUtc: selected.start });
    }
  }
  return { ok: true, value: { assignments, unassigned } };
}
