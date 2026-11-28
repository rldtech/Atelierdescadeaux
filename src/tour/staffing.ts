import type { Shift, StaffingError, StaffingPlan, TourResult, Worker } from "./types";

const integer = (n: unknown, min: number, max: number): n is number =>
  typeof n === "number" && Number.isSafeInteger(n) && n >= min && n <= max;
const id = (v: unknown): v is string => typeof v === "string" && v.length > 0 && v.trim() === v;
const compare = (a: string, b: string): number => a < b ? -1 : a > b ? 1 : 0;

export function staffShifts(workers: Worker[], shifts: Shift[]): TourResult<StaffingPlan, StaffingError> {
  if (!Array.isArray(workers) || !Array.isArray(shifts)) return { ok: false, code: "INVALID_INPUT" };
  for (const w of workers) {
    if (!w || typeof w !== "object" || !id(w.id) || !Array.isArray(w.skills) ||
      !integer(w.availableFrom, 0, 100000) || !integer(w.availableUntil, 0, 100000) ||
      w.availableFrom >= w.availableUntil || !integer(w.maxMinutes, 0, 100000)) return { ok: false, code: "INVALID_INPUT" };
    const skills = new Set<string>();
    for (const skill of w.skills) {
      if (!id(skill) || skills.has(skill)) return { ok: false, code: "INVALID_INPUT" };
      skills.add(skill);
    }
  }
  for (const s of shifts) {
    if (!s || typeof s !== "object" || !id(s.id) || !id(s.skill) ||
      !integer(s.start, 0, 100000) || !integer(s.end, 0, 100000) || s.start >= s.end) {
      return { ok: false, code: "INVALID_INPUT" };
    }
  }
  if (new Set(workers.map(w => w.id)).size !== workers.length || new Set(shifts.map(s => s.id)).size !== shifts.length) {
    return { ok: false, code: "DUPLICATE_ID" };
  }
  const states = workers.map(worker => ({ worker, minutes: 0, booked: [] as Shift[] }));
  const orderedWorkers = [...states].sort((a, b) => compare(a.worker.id, b.worker.id));
  const assigned: StaffingPlan["assigned"] = [];
  const unfilled: string[] = [];
  for (const shift of [...shifts].sort((a, b) => a.start - b.start || compare(a.id, b.id))) {
    const state = orderedWorkers.find(({ worker, minutes, booked }) =>
      worker.skills.includes(shift.skill) && worker.availableFrom <= shift.start && worker.availableUntil >= shift.end &&
      minutes + shift.end - shift.start <= worker.maxMinutes &&
      booked.every(s => s.end <= shift.start || s.start >= shift.end));
    if (!state) unfilled.push(shift.id);
    else {
      state.minutes += shift.end - shift.start;
      state.booked.push(shift);
      assigned.push({ shiftId: shift.id, workerId: state.worker.id });
    }
  }
  return { ok: true, value: { assigned, unfilled, totals: states.map(s => ({ workerId: s.worker.id, minutes: s.minutes })) } };
}
