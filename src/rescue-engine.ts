import type { State } from "./rescue-types.js";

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

  if (result.failed.includes(brokenSleighId)) return result;
  result.failed.push(brokenSleighId);

  const released = result.parcels
    .filter((parcel) => result.assignments[parcel.id] === brokenSleighId)
    .sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
  for (const parcel of released) delete result.assignments[parcel.id];

  const failed = new Set(result.failed);
  const available = result.sleighs
    .filter((sleigh) => !failed.has(sleigh.id))
    .sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
  const remaining = new Map(available.map((sleigh) => [sleigh.id, sleigh.capacity]));
  for (const parcel of result.parcels) {
    if (!Object.hasOwn(result.assignments, parcel.id)) continue;
    const sleighId = result.assignments[parcel.id]!;
    const capacity = remaining.get(sleighId);
    if (capacity !== undefined) remaining.set(sleighId, capacity - parcel.weight);
  }

  for (const parcel of released) {
    const sleigh = available.find((candidate) => remaining.get(candidate.id)! >= parcel.weight);
    if (sleigh) {
      Object.defineProperty(result.assignments, parcel.id, {
        value: sleigh.id, enumerable: true, configurable: true, writable: true,
      });
      remaining.set(sleigh.id, remaining.get(sleigh.id)! - parcel.weight);
    }
  }
  return result;
}
