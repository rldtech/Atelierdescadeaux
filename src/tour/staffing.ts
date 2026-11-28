import type { Worker, Shift, StaffingPlan, StaffingError, TourResult } from "./types";
const integer = (n: unknown, min: number, max: number) => typeof n === "number" && Number.isSafeInteger(n) && n >= min && n <= max;
const id = (s: unknown) => typeof s === "string" && s.length > 0 && s.trim() === s;
const cmp = (a: string, b: string) => a < b ? -1 : a > b ? 1 : 0;
export function staffShifts(workers: Worker[], shifts: Shift[]): TourResult<StaffingPlan, StaffingError> {
  if (!Array.isArray(workers) || !Array.isArray(shifts) || !Array.from(workers).every(w => w !== null && typeof w === "object" && !Array.isArray(w) && id(w.id) && Array.isArray(w.skills) && Array.from(w.skills).every(id) && new Set(w.skills).size === w.skills.length && integer(w.availableFrom, 0, 100000) && integer(w.availableUntil, 0, 100000) && w.availableFrom < w.availableUntil && integer(w.maxMinutes, 0, 100000)) || !Array.from(shifts).every(s => s !== null && typeof s === "object" && !Array.isArray(s) && id(s.id) && id(s.skill) && integer(s.start, 0, 100000) && integer(s.end, 0, 100000) && s.start < s.end)) return { ok: false, code: "INVALID_INPUT" };
  if (new Set(workers.map(w => w.id)).size !== workers.length || new Set(shifts.map(s => s.id)).size !== shifts.length) return { ok: false, code: "DUPLICATE_ID" };
  const state = workers.map(w => ({ worker: w, minutes: 0, shifts: [] as Shift[] }));
  const sortedWorkers = [...state].sort((a, b) => cmp(a.worker.id, b.worker.id));
  const assigned: StaffingPlan["assigned"] = [], unfilled: string[] = [];
  for (const shift of [...shifts].sort((a, b) => a.start - b.start || cmp(a.id, b.id))) {
    const match = sortedWorkers.find(({ worker, minutes, shifts: booked }) => worker.skills.includes(shift.skill) && worker.availableFrom <= shift.start && worker.availableUntil >= shift.end && minutes + shift.end - shift.start <= worker.maxMinutes && booked.every(s => s.end <= shift.start || s.start >= shift.end));
    if (!match) unfilled.push(shift.id);
    else { match.minutes += shift.end - shift.start; match.shifts.push(shift); assigned.push({ shiftId: shift.id, workerId: match.worker.id }); }
  }
  return { ok: true, value: { assigned, unfilled, totals: state.map(s => ({ workerId: s.worker.id, minutes: s.minutes })) } };
}
