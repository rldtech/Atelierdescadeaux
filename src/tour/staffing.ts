import type { Worker, Shift, StaffingPlan, StaffingError, TourResult } from "./types";

const integer = (n: unknown, min: number, max: number): n is number =>
  typeof n === "number" && Number.isSafeInteger(n) && n >= min && n <= max;
const id = (s: unknown): s is string => typeof s === "string" && s.length > 0 && s.trim() === s;
const compare = (a: string, b: string): number => a < b ? -1 : a > b ? 1 : 0;

export function staffShifts(workers: Worker[], shifts: Shift[]): TourResult<StaffingPlan, StaffingError> {
  if (!Array.isArray(workers) || !Array.isArray(shifts) || Array.from(workers).some(w =>
    !w || typeof w !== "object" || Array.isArray(w) || !id(w.id) || !Array.isArray(w.skills) ||
    Array.from(w.skills).some(s => !id(s)) || new Set(w.skills).size !== w.skills.length ||
    !integer(w.availableFrom, 0, 100000) || !integer(w.availableUntil, 0, 100000) ||
    w.availableFrom >= w.availableUntil || !integer(w.maxMinutes, 0, 100000)) ||
    Array.from(shifts).some(s => !s || typeof s !== "object" || Array.isArray(s) || !id(s.id) || !id(s.skill) ||
      !integer(s.start, 0, 100000) || !integer(s.end, 0, 100000) || s.start >= s.end)) {
    return { ok: false, code: "INVALID_INPUT" };
  }
  if (new Set(workers.map(w => w.id)).size !== workers.length || new Set(shifts.map(s => s.id)).size !== shifts.length)
    return { ok: false, code: "DUPLICATE_ID" };
  const states = workers.map(w => ({ worker: w, minutes: 0, shifts: [] as Shift[] }));
  const sortedWorkers = [...states].sort((a, b) => compare(a.worker.id, b.worker.id));
  const assigned: StaffingPlan["assigned"] = [];
  const unfilled: string[] = [];
  for (const shift of [...shifts].sort((a, b) => a.start - b.start || compare(a.id, b.id))) {
    const duration = shift.end - shift.start;
    const state = sortedWorkers.find(({ worker, minutes, shifts: allocated }) =>
      worker.skills.includes(shift.skill) && worker.availableFrom <= shift.start && worker.availableUntil >= shift.end &&
      minutes + duration <= worker.maxMinutes && allocated.every(s => shift.start >= s.end || s.start >= shift.end));
    if (!state) unfilled.push(shift.id);
    else {
      state.minutes += duration;
      state.shifts.push(shift);
      assigned.push({ shiftId: shift.id, workerId: state.worker.id });
    }
  }
  return { ok: true, value: { assigned, unfilled, totals: states.map(s => ({ workerId: s.worker.id, minutes: s.minutes })) } };
}
