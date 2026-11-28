import type { State } from "./rescue-types";

const compareIds = (left: string, right: string): number =>
  left < right ? -1 : left > right ? 1 : 0;

export function reassign(state: State, brokenSleighId: string): State {
  if (!state.sleighs.some((sleigh) => sleigh.id === brokenSleighId)) {
    throw new Error("Unknown sleigh");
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

  const released: string[] = [];
  for (const [parcelId, sleighId] of Object.entries(result.assignments)) {
    if (sleighId === brokenSleighId) {
      released.push(parcelId);
      delete result.assignments[parcelId];
    }
  }

  const remaining = new Map(
    result.sleighs.map((sleigh) => [sleigh.id, sleigh.capacity]),
  );
  const parcels = new Map(result.parcels.map((parcel) => [parcel.id, parcel]));
  for (const [parcelId, sleighId] of Object.entries(result.assignments)) {
    remaining.set(sleighId, remaining.get(sleighId)! - parcels.get(parcelId)!.weight);
  }

  const failed = new Set(result.failed);
  const candidates = result.sleighs
    .filter((sleigh) => !failed.has(sleigh.id))
    .sort((a, b) => compareIds(a.id, b.id));
  for (const parcelId of released.sort(compareIds)) {
    const weight = parcels.get(parcelId)!.weight;
    const target = candidates.find((sleigh) => remaining.get(sleigh.id)! >= weight);
    if (target) {
      Object.defineProperty(result.assignments, parcelId, {
        value: target.id,
        writable: true,
        enumerable: true,
        configurable: true,
      });
      remaining.set(target.id, remaining.get(target.id)! - weight);
    }
  }

  return result;
}
