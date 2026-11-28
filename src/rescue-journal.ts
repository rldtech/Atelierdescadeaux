import type { State } from "./rescue-types.js";

function objectWithKeys(value: unknown, keys: string[]): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    && Object.keys(value).length === keys.length
    && keys.every((key) => Object.hasOwn(value, key));
}

function nonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.length > 0;
}

function uniqueStrings(value: unknown): value is string[] {
  return Array.isArray(value) && value.every(nonEmptyString) && new Set(value).size === value.length;
}

function validateState(value: unknown): asserts value is State {
  if (!objectWithKeys(value, ["parcels", "sleighs", "assignments", "failed", "loaded", "shipped"])
    || !Array.isArray(value.parcels) || !Array.isArray(value.sleighs)
    || typeof value.assignments !== "object" || value.assignments === null || Array.isArray(value.assignments)
    || !uniqueStrings(value.failed) || !uniqueStrings(value.loaded) || !uniqueStrings(value.shipped)) {
    throw new Error("Invalid state");
  }

  const parcels = new Map<string, { weight: number }>();
  for (const parcel of value.parcels) {
    if (!objectWithKeys(parcel, ["id", "destination", "weight", "priority"])
      || !nonEmptyString(parcel.id) || !nonEmptyString(parcel.destination)
      || typeof parcel.weight !== "number" || !Number.isSafeInteger(parcel.weight) || parcel.weight <= 0
      || typeof parcel.priority !== "number" || !Number.isSafeInteger(parcel.priority)
      || parcels.has(parcel.id)) {
      throw new Error("Invalid parcel");
    }
    parcels.set(parcel.id, { weight: parcel.weight });
  }

  const capacities = new Map<string, number>();
  for (const sleigh of value.sleighs) {
    if (!objectWithKeys(sleigh, ["id", "capacity", "destinations"])
      || !nonEmptyString(sleigh.id) || typeof sleigh.capacity !== "number"
      || !Number.isSafeInteger(sleigh.capacity) || sleigh.capacity < 0
      || !uniqueStrings(sleigh.destinations) || capacities.has(sleigh.id)) {
      throw new Error("Invalid sleigh");
    }
    capacities.set(sleigh.id, sleigh.capacity);
  }

  const failed = new Set(value.failed);
  const loaded = new Set(value.loaded);
  if (value.failed.some((id) => !capacities.has(id))
    || value.loaded.some((id) => !parcels.has(id))
    || value.shipped.some((id) => !loaded.has(id))) {
    throw new Error("Invalid state references");
  }

  const assignments = value.assignments as Record<string, unknown>;
  for (const [parcelId, sleighId] of Object.entries(assignments)) {
    const parcel = parcels.get(parcelId);
    if (!parcel || !nonEmptyString(sleighId) || !capacities.has(sleighId)
      || (failed.has(sleighId) && !loaded.has(parcelId))) {
      throw new Error("Invalid assignment");
    }
    const remaining = capacities.get(sleighId)!;
    if (parcel.weight > remaining) throw new Error("Sleigh capacity exceeded");
    capacities.set(sleighId, remaining - parcel.weight);
  }
  if (value.loaded.some((id) => !Object.hasOwn(assignments, id))) {
    throw new Error("Loaded parcel is not assigned");
  }
}

export function save(state: State): string {
  return JSON.stringify(state);
}

export function load(serialized: string): State {
  const value: unknown = JSON.parse(serialized);
  validateState(value);
  return value;
}
