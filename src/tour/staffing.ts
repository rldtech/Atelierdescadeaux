import type { Shift, StaffingError, StaffingPlan, TourResult, Worker } from "./types";

const integer = (value: unknown): value is number =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= 0 && value <= 100_000;
const id = (value: unknown): value is string =>
  typeof value === "string" && value.length > 0 && value.trim() === value;
const compare = (a: string, b: string): number => a < b ? -1 : a > b ? 1 : 0;

export function staffShifts(workers: Worker[], shifts: Shift[]): TourResult<StaffingPlan, StaffingError> {
  if (!Array.isArray(workers) || !Array.isArray(shifts)) return { ok: false, code: "INVALID_INPUT" };
  for (const worker of workers) {
    if (!worker || typeof worker !== "object" || !id(worker.id) || !Array.isArray(worker.skills) ||
      !integer(worker.availableFrom) || !integer(worker.availableUntil) || worker.availableFrom >= worker.availableUntil ||
      !integer(worker.maxMinutes)) return { ok: false, code: "INVALID_INPUT" };
    for (const skill of worker.skills) if (!id(skill)) return { ok: false, code: "INVALID_INPUT" };
    if (new Set(worker.skills).size !== worker.skills.length) return { ok: false, code: "INVALID_INPUT" };
  }
  for (const shift of shifts) {
    if (!shift || typeof shift !== "object" || !id(shift.id) || !id(shift.skill) ||
      !integer(shift.start) || !integer(shift.end) || shift.start >= shift.end) return { ok: false, code: "INVALID_INPUT" };
  }
  if (new Set(workers.map((worker) => worker.id)).size !== workers.length ||
    new Set(shifts.map((shift) => shift.id)).size !== shifts.length) return { ok: false, code: "DUPLICATE_ID" };
  const state = workers.map((worker) => ({ worker, minutes: 0, shifts: [] as Shift[] }));
  const sortedWorkers = [...state].sort((a, b) => compare(a.worker.id, b.worker.id));
  const assigned: StaffingPlan["assigned"] = [], unfilled: string[] = [];
  for (const shift of [...shifts].sort((a, b) => a.start - b.start || compare(a.id, b.id))) {
    const duration = shift.end - shift.start;
    const selected = sortedWorkers.find(({ worker, minutes, shifts: assignedShifts }) =>
      worker.skills.includes(shift.skill) && worker.availableFrom <= shift.start && worker.availableUntil >= shift.end &&
      minutes + duration <= worker.maxMinutes &&
      assignedShifts.every((existing) => existing.end <= shift.start || shift.end <= existing.start));
    if (!selected) { unfilled.push(shift.id); continue; }
    selected.minutes += duration;
    selected.shifts.push(shift);
    assigned.push({ shiftId: shift.id, workerId: selected.worker.id });
  }
  return { ok: true, value: { assigned, unfilled, totals: state.map(({ worker, minutes }) => ({ workerId: worker.id, minutes })) } };
}
