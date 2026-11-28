import type { State } from "./rescue-types.js";

const compare = (a: string, b: string): number => a < b ? -1 : a > b ? 1 : 0;

export function reassign(state: State, brokenSleighId: string): State {
  if (!state.sleighs.some((sleigh) => sleigh.id === brokenSleighId)) {
    throw new Error("Unknown sleigh");
  }

  const assignments = new Map(Object.entries(state.assignments));
  const result: State = {
    parcels: state.parcels.map((parcel) => ({ ...parcel })),
    sleighs: state.sleighs.map((sleigh) => ({ ...sleigh, destinations: [...sleigh.destinations] })),
    assignments: Object.fromEntries(assignments),
    failed: [...state.failed],
    loaded: [...state.loaded],
    shipped: [...state.shipped],
  };
  if (state.failed.includes(brokenSleighId)) return result;

  result.failed.push(brokenSleighId);
  const remaining = new Map(state.sleighs.map((sleigh) => [sleigh.id, sleigh.capacity]));
  const weights = new Map(state.parcels.map((parcel) => [parcel.id, parcel.weight]));
  const released: string[] = [];
  for (const [parcelId, sleighId] of assignments) {
    if (sleighId === brokenSleighId) {
      released.push(parcelId);
      assignments.delete(parcelId);
    } else {
      remaining.set(sleighId, remaining.get(sleighId)! - weights.get(parcelId)!);
    }
  }

  const available = state.sleighs
    .filter((sleigh) => !result.failed.includes(sleigh.id))
    .map((sleigh) => sleigh.id)
    .sort(compare);
  for (const parcelId of released.sort(compare)) {
    const weight = weights.get(parcelId)!;
    for (const sleighId of available) {
      const capacity = remaining.get(sleighId)!;
      if (weight <= capacity) {
        assignments.set(parcelId, sleighId);
        remaining.set(sleighId, capacity - weight);
        break;
      }
    }
  }
  result.assignments = Object.fromEntries(assignments);
  return result;
}
