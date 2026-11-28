import type { State } from "./rescue-types.js";

function object(value: unknown): value is Record<string, unknown> {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function fields(value: unknown, names: string[]): asserts value is Record<string, unknown> {
  if (!object(value) || Reflect.ownKeys(value).length !== names.length
      || names.some((name) => !Object.hasOwn(value, name))) {
    throw new Error("Invalid object fields");
  }
}

function nonempty(value: unknown): value is string {
  return typeof value === "string" && value.length > 0;
}

function strings(value: unknown): value is string[] {
  return Array.isArray(value)
    && Array.from(value).every(nonempty)
    && new Set(value).size === value.length;
}

export function assertState(value: unknown): asserts value is State {
  fields(value, ["parcels", "sleighs", "assignments", "failed", "loaded", "shipped"]);
  if (!Array.isArray(value.parcels) || !Array.isArray(value.sleighs)
      || !object(value.assignments) || !strings(value.failed)
      || !strings(value.loaded) || !strings(value.shipped)) {
    throw new Error("Invalid state");
  }

  const parcels = new Map<string, { destination: string; weight: number }>();
  for (const parcel of value.parcels) {
    fields(parcel, ["id", "destination", "weight", "priority"]);
    if (!nonempty(parcel.id) || !nonempty(parcel.destination)
        || !Number.isSafeInteger(parcel.weight) || (parcel.weight as number) <= 0
        || !Number.isSafeInteger(parcel.priority) || parcels.has(parcel.id)) {
      throw new Error("Invalid parcel");
    }
    parcels.set(parcel.id, { destination: parcel.destination, weight: parcel.weight as number });
  }

  const sleighs = new Map<string, { capacity: number; destinations: string[] }>();
  for (const sleigh of value.sleighs) {
    fields(sleigh, ["id", "capacity", "destinations"]);
    if (!nonempty(sleigh.id) || !Number.isSafeInteger(sleigh.capacity)
        || (sleigh.capacity as number) < 0 || !strings(sleigh.destinations)
        || sleighs.has(sleigh.id)) {
      throw new Error("Invalid sleigh");
    }
    sleighs.set(sleigh.id, {
      capacity: sleigh.capacity as number,
      destinations: sleigh.destinations,
    });
  }

  const failed = new Set(value.failed);
  const loaded = new Set(value.loaded);
  if (value.failed.some((id) => !sleighs.has(id))
      || value.loaded.some((id) => !parcels.has(id) || !Object.hasOwn(value.assignments as object, id))
      || value.shipped.some((id) => !parcels.has(id) || !loaded.has(id))) {
    throw new Error("Invalid state references");
  }

  const remaining = new Map([...sleighs].map(([id, sleigh]) => [id, sleigh.capacity]));
  for (const key of Reflect.ownKeys(value.assignments)) {
    if (typeof key !== "string" || !nonempty(key)) throw new Error("Invalid assignment");
    const parcel = parcels.get(key);
    const sleighId = value.assignments[key];
    if (!parcel || !nonempty(sleighId)) throw new Error("Invalid assignment");
    const sleigh = sleighs.get(sleighId);
    if (!sleigh || (failed.has(sleighId) && !loaded.has(key))
        || (!sleigh.destinations.includes(parcel.destination)
          && !(failed.has(sleighId) && loaded.has(key)))) {
      throw new Error("Invalid assignment");
    }
    const capacity = remaining.get(sleighId)!;
    if (parcel.weight > capacity) throw new Error("Sleigh capacity exceeded");
    remaining.set(sleighId, capacity - parcel.weight);
  }
}
