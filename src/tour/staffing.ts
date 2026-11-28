import type { Worker, Shift, StaffingPlan, StaffingError, TourResult } from "./types";
const id = (v: unknown): v is string => typeof v === "string" && v.length > 0 && v.trim() === v;
const num = (v: unknown, min: number, max: number): v is number => typeof v === "number" && Number.isSafeInteger(v) && v >= min && v <= max;
const cmp = (a: string, b: string) => a < b ? -1 : a > b ? 1 : 0;
export function staffShifts(workers: Worker[], shifts: Shift[]): TourResult<StaffingPlan, StaffingError> {
  if (!Array.isArray(workers) || !Array.isArray(shifts) || !Array.from(workers).every(w => w != null && typeof w === "object" && !Array.isArray(w) && id(w.id) && Array.isArray(w.skills) && Array.from(w.skills).every(id) && new Set(w.skills).size === w.skills.length && num(w.availableFrom, 0, 100000) && num(w.availableUntil, 0, 100000) && w.availableFrom < w.availableUntil && num(w.maxMinutes, 0, 100000)) || !Array.from(shifts).every(s => s != null && typeof s === "object" && !Array.isArray(s) && id(s.id) && id(s.skill) && num(s.start, 0, 100000) && num(s.end, 0, 100000) && s.start < s.end)) return { ok: false, code: "INVALID_INPUT" };
  if (new Set(workers.map(w => w.id)).size !== workers.length || new Set(shifts.map(s => s.id)).size !== shifts.length) return { ok: false, code: "DUPLICATE_ID" };
  const states = workers.map(w => ({ worker: w, minutes: 0, shifts: [] as Shift[] })), sorted = [...states].sort((a, b) => cmp(a.worker.id, b.worker.id));
  const assigned: StaffingPlan["assigned"] = [], unfilled: string[] = [];
  for (const s of [...shifts].sort((a, b) => a.start - b.start || cmp(a.id, b.id))) {
    const state = sorted.find(({ worker: w, minutes, shifts: booked }) => w.skills.includes(s.skill) && w.availableFrom <= s.start && w.availableUntil >= s.end && minutes + s.end - s.start <= w.maxMinutes && Array.from(booked).every(b => s.end <= b.start || s.start >= b.end));
    if (!state) unfilled.push(s.id);
    else { state.minutes += s.end - s.start; state.shifts.push(s); assigned.push({ shiftId: s.id, workerId: state.worker.id }); }
  }
  return { ok: true, value: { assigned, unfilled, totals: states.map(s => ({ workerId: s.worker.id, minutes: s.minutes })) } };
}
