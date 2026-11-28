import type { State } from "./rescue-types.js";
import { assertState } from "./rescue-validation.js";

function compareIds(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

export function reassign(state: State, brokenSleighId: string): State {
  assertState(state);
  if (!state.sleighs.some((sleigh) => sleigh.id === brokenSleighId)) {
    throw new Error("Unknown sleigh");
  }

  const result: State = {
    parcels: state.parcels.map((parcel) => ({ ...parcel })),
    sleighs: state.sleighs.map((sleigh) => ({ ...sleigh, destinations: [...sleigh.destinations] })),
    assignments: Object.fromEntries(Object.entries(state.assignments)),
    failed: [...state.failed],
    loaded: [...state.loaded],
    shipped: [...state.shipped],
  };
  if (result.failed.includes(brokenSleighId)) return result;

  result.failed.push(brokenSleighId);
  const loaded = new Set(result.loaded);
  for (const [parcelId, sleighId] of Object.entries(result.assignments)) {
    if (sleighId === brokenSleighId && !loaded.has(parcelId)) delete result.assignments[parcelId];
  }

  const failed = new Set(result.failed);
  const available = result.sleighs
    .filter((sleigh) => !failed.has(sleigh.id))
    .sort((a, b) => compareIds(a.id, b.id));
  const remaining = new Map(available.map((sleigh) => [sleigh.id, sleigh.capacity]));
  for (const parcel of result.parcels) {
    if (Object.hasOwn(result.assignments, parcel.id)) {
      const sleighId = result.assignments[parcel.id]!;
      const capacity = remaining.get(sleighId);
      if (capacity !== undefined) remaining.set(sleighId, capacity - parcel.weight);
    }
  }

  const candidates = result.parcels
    .filter((parcel) => !Object.hasOwn(result.assignments, parcel.id) && !loaded.has(parcel.id))
    .sort((a, b) => a.priority === b.priority ? compareIds(a.id, b.id) : a.priority > b.priority ? -1 : 1);
  for (const parcel of candidates) {
    const sleigh = available.find((item) =>
      item.destinations.includes(parcel.destination) && remaining.get(item.id)! >= parcel.weight);
    if (sleigh) {
      Object.defineProperty(result.assignments, parcel.id, {
        value: sleigh.id, enumerable: true, configurable: true, writable: true,
      });
      remaining.set(sleigh.id, remaining.get(sleigh.id)! - parcel.weight);
    }
  }
  return result;
}
