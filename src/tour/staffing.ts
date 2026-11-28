import type { Worker, Shift, StaffingPlan, StaffingError, TourResult } from "./types";

const id = (v: unknown): v is string => typeof v === "string" && v.length > 0 && v.trim() === v;
const int = (v: unknown, min: number, max: number): v is number => Number.isSafeInteger(v) && (v as number) >= min && (v as number) <= max;
const cmp = (a: string, b: string) => a < b ? -1 : a > b ? 1 : 0;

export function staffShifts(workers: Worker[], shifts: Shift[]): TourResult<StaffingPlan, StaffingError> {
  if (!Array.isArray(workers) || !Array.isArray(shifts) || !Array.from(workers).every(w => w !== null && typeof w === "object" && id(w.id) && Array.isArray(w.skills) && Array.from(w.skills).every(id) && new Set(w.skills).size === w.skills.length && int(w.availableFrom, 0, 100000) && int(w.availableUntil, 0, 100000) && w.availableFrom < w.availableUntil && int(w.maxMinutes, 0, 100000)) || !Array.from(shifts).every(s => s !== null && typeof s === "object" && id(s.id) && id(s.skill) && int(s.start, 0, 100000) && int(s.end, 0, 100000) && s.start < s.end)) return { ok: false, code: "INVALID_INPUT" };
  if (new Set(workers.map(w => w.id)).size !== workers.length || new Set(shifts.map(s => s.id)).size !== shifts.length) return { ok: false, code: "DUPLICATE_ID" };
  const state = workers.map(w => ({ worker: w, minutes: 0, shifts: [] as Shift[] }));
  const sorted = [...state].sort((a, b) => cmp(a.worker.id, b.worker.id));
  const assigned: StaffingPlan["assigned"] = [], unfilled: string[] = [];
  for (const shift of [...shifts].sort((a, b) => a.start - b.start || cmp(a.id, b.id))) {
    const duration = shift.end - shift.start;
    const chosen = sorted.find(({ worker, minutes, shifts: booked }) => worker.skills.includes(shift.skill) && worker.availableFrom <= shift.start && worker.availableUntil >= shift.end && minutes + duration <= worker.maxMinutes && booked.every(s => s.end <= shift.start || s.start >= shift.end));
    if (!chosen) unfilled.push(shift.id);
    else { chosen.minutes += duration; chosen.shifts.push(shift); assigned.push({ shiftId: shift.id, workerId: chosen.worker.id }); }
  }
  return { ok: true, value: { assigned, unfilled, totals: state.map(s => ({ workerId: s.worker.id, minutes: s.minutes })) } };
}
