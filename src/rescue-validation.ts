import type { State } from "./rescue-types.js";

function object(value: unknown, fields?: string[]): asserts value is Record<string, unknown> {
  if (value === null || typeof value !== "object" || Array.isArray(value) ||
      (Object.getPrototypeOf(value) !== Object.prototype && Object.getPrototypeOf(value) !== null)) {
    throw new Error("Expected an object");
  }
  if (fields) {
    const keys = Reflect.ownKeys(value);
    if (keys.length !== fields.length || fields.some((field) => !Object.hasOwn(value, field))) {
      throw new Error("Unexpected or missing fields");
    }
  }
}

function id(value: unknown): asserts value is string {
  if (typeof value !== "string" || value.length === 0) {
    throw new Error("Expected a non-empty string");
  }
}

function idSet(value: unknown): Set<string> {
  if (!Array.isArray(value)) throw new Error("Expected an array");
  const result = new Set<string>();
  for (const item of value) {
    id(item);
    if (result.has(item)) throw new Error("Duplicate identifier");
    result.add(item);
  }
  return result;
}

export function assertState(value: unknown): asserts value is State {
  object(value, ["parcels", "sleighs", "assignments", "failed", "loaded", "shipped"]);
  if (!Array.isArray(value.parcels) || !Array.isArray(value.sleighs)) {
    throw new Error("Expected parcels and sleighs arrays");
  }

  const parcels = new Map<string, { destination: string; weight: number }>();
  for (const parcel of value.parcels) {
    object(parcel, ["id", "destination", "weight", "priority"]);
    id(parcel.id);
    id(parcel.destination);
    if (typeof parcel.weight !== "number" || !Number.isSafeInteger(parcel.weight) || parcel.weight <= 0 ||
        typeof parcel.priority !== "number" || !Number.isSafeInteger(parcel.priority)) {
      throw new Error("Invalid parcel numbers");
    }
    if (parcels.has(parcel.id)) throw new Error("Duplicate parcel");
    parcels.set(parcel.id, { destination: parcel.destination, weight: parcel.weight });
  }

  const sleighs = new Map<string, { remaining: number; destinations: Set<string> }>();
  for (const sleigh of value.sleighs) {
    object(sleigh, ["id", "capacity", "destinations"]);
    id(sleigh.id);
    if (typeof sleigh.capacity !== "number" || !Number.isSafeInteger(sleigh.capacity) || sleigh.capacity < 0) {
      throw new Error("Invalid capacity");
    }
    if (sleighs.has(sleigh.id)) throw new Error("Duplicate sleigh");
    sleighs.set(sleigh.id, { remaining: sleigh.capacity, destinations: idSet(sleigh.destinations) });
  }

  const failed = idSet(value.failed);
  const loaded = idSet(value.loaded);
  const shipped = idSet(value.shipped);
  for (const sleighId of failed) {
    if (!sleighs.has(sleighId)) throw new Error("Unknown failed sleigh");
  }
  for (const parcelId of loaded) {
    if (!parcels.has(parcelId)) throw new Error("Unknown loaded parcel");
  }
  for (const parcelId of shipped) {
    if (!loaded.has(parcelId)) throw new Error("Shipped parcel is not loaded");
  }

  object(value.assignments);
  for (const key of Reflect.ownKeys(value.assignments)) {
    if (typeof key !== "string") throw new Error("Invalid assignment key");
    id(key);
    const sleighId = value.assignments[key];
    id(sleighId);
    const parcel = parcels.get(key);
    const sleigh = sleighs.get(sleighId);
    if (!parcel || !sleigh) throw new Error("Unknown assignment reference");
    if (failed.has(sleighId) && !loaded.has(key)) throw new Error("Unloaded parcel on failed sleigh");
    if (!sleigh.destinations.has(parcel.destination)) throw new Error("Unsupported destination");
    if (parcel.weight > sleigh.remaining) throw new Error("Sleigh over capacity");
    sleigh.remaining -= parcel.weight;
  }
  for (const parcelId of loaded) {
    if (!Object.hasOwn(value.assignments, parcelId)) throw new Error("Loaded parcel is not assigned");
  }
}
