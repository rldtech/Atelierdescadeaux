import type { State } from "./rescue-types.js";

const compareIds = (a: string, b: string): number => a < b ? -1 : a > b ? 1 : 0;

export function reassign(state: State, brokenSleighId: string): State {
  if (!state.sleighs.some((sleigh) => sleigh.id === brokenSleighId)) {
    throw new Error(`Unknown sleigh: ${brokenSleighId}`);
  }

  const result: State = {
    parcels: state.parcels.map((parcel) => ({ ...parcel })),
    sleighs: state.sleighs.map((sleigh) => ({
      ...sleigh,
      destinations: [...sleigh.destinations],
    })),
    assignments: { ...state.assignments },
    failed: [...state.failed],
    loaded: [...state.loaded],
    shipped: [...state.shipped],
  };
  if (state.failed.includes(brokenSleighId)) return result;

  result.failed.push(brokenSleighId);
  const assignments = new Map(Object.entries(result.assignments));
  const released = result.parcels
    .filter((parcel) => assignments.get(parcel.id) === brokenSleighId)
    .sort((a, b) => compareIds(a.id, b.id));
  for (const parcel of released) assignments.delete(parcel.id);

  const available = result.sleighs
    .filter((sleigh) => !result.failed.includes(sleigh.id))
    .sort((a, b) => compareIds(a.id, b.id));
  const remaining = new Map(available.map((sleigh) => [sleigh.id, sleigh.capacity]));
  for (const parcel of result.parcels) {
    const sleighId = assignments.get(parcel.id);
    if (sleighId !== undefined && remaining.has(sleighId)) {
      remaining.set(sleighId, remaining.get(sleighId)! - parcel.weight);
    }
  }
  for (const parcel of released) {
    const sleigh = available.find((candidate) => remaining.get(candidate.id)! >= parcel.weight);
    if (sleigh) {
      assignments.set(parcel.id, sleigh.id);
      remaining.set(sleigh.id, remaining.get(sleigh.id)! - parcel.weight);
    }
  }
  result.assignments = Object.fromEntries(assignments);
  return result;
}
