import type { State } from "./rescue-types";

function object(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function keys(value: Record<string, unknown>, expected: string[]): boolean {
  const actual = Reflect.ownKeys(value);
  return actual.length === expected.length &&
    expected.every((key) => Object.hasOwn(value, key));
}

function id(value: unknown): value is string {
  return typeof value === "string" && value.length > 0;
}

function uniqueStrings(value: unknown): value is string[] {
  return Array.isArray(value) && Array.from(value).every(id) && new Set(value).size === value.length;
}

export function assertState(value: unknown): asserts value is State {
  if (!object(value) || !keys(value, ["parcels", "sleighs", "assignments", "failed", "loaded", "shipped"]) ||
      !Array.isArray(value.parcels) || !Array.isArray(value.sleighs) ||
      !object(value.assignments) || !uniqueStrings(value.failed) ||
      !uniqueStrings(value.loaded) || !uniqueStrings(value.shipped)) {
    throw new Error("Invalid state");
  }

  const parcels = new Map<string, { destination: string; weight: number }>();
  for (const parcel of value.parcels) {
    if (!object(parcel) || !keys(parcel, ["id", "destination", "weight", "priority"]) ||
        !id(parcel.id) || !id(parcel.destination) ||
        typeof parcel.weight !== "number" || !Number.isSafeInteger(parcel.weight) || parcel.weight <= 0 ||
        typeof parcel.priority !== "number" || !Number.isSafeInteger(parcel.priority) || parcels.has(parcel.id)) {
      throw new Error("Invalid parcel");
    }
    parcels.set(parcel.id, { destination: parcel.destination, weight: parcel.weight });
  }

  const sleighs = new Map<string, { remaining: number; destinations: string[] }>();
  for (const sleigh of value.sleighs) {
    if (!object(sleigh) || !keys(sleigh, ["id", "capacity", "destinations"]) ||
        !id(sleigh.id) || typeof sleigh.capacity !== "number" ||
        !Number.isSafeInteger(sleigh.capacity) || sleigh.capacity < 0 ||
        !uniqueStrings(sleigh.destinations) || sleighs.has(sleigh.id)) {
      throw new Error("Invalid sleigh");
    }
    sleighs.set(sleigh.id, { remaining: sleigh.capacity, destinations: sleigh.destinations });
  }

  const failed = new Set(value.failed);
  const loaded = new Set(value.loaded);
  for (const sleighId of failed) {
    if (!sleighs.has(sleighId)) throw new Error("Unknown failed sleigh");
  }
  for (const parcelId of loaded) {
    if (!parcels.has(parcelId) || !Object.hasOwn(value.assignments, parcelId)) {
      throw new Error("Invalid loaded parcel");
    }
  }
  for (const parcelId of value.shipped) {
    if (!loaded.has(parcelId)) throw new Error("Invalid shipped parcel");
  }
  for (const key of Reflect.ownKeys(value.assignments)) {
    if (typeof key !== "string") throw new Error("Invalid assignment");
    const parcel = parcels.get(key);
    const sleighId = value.assignments[key];
    const sleigh = typeof sleighId === "string" ? sleighs.get(sleighId) : undefined;
    if (!parcel || typeof sleighId !== "string" || !sleigh || !sleigh.destinations.includes(parcel.destination) ||
        (failed.has(sleighId) && !loaded.has(key)) ||
        parcel.weight > sleigh.remaining) {
      throw new Error("Invalid assignment");
    }
    sleigh.remaining -= parcel.weight;
  }
}
