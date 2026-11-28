import type { State } from "./rescue-types.js";

function object(value: unknown, keys: string[]): asserts value is Record<string, unknown> {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("Expected an object");
  }
  const actual = Object.keys(value);
  if (actual.length !== keys.length || keys.some((key) => !Object.hasOwn(value, key))) {
    throw new Error("Invalid object fields");
  }
}

function nonempty(value: unknown): asserts value is string {
  if (typeof value !== "string" || value.length === 0) throw new Error("Expected a non-empty string");
}

function strings(value: unknown): asserts value is string[] {
  if (!Array.isArray(value)) throw new Error("Expected an array");
  const seen = new Set<string>();
  for (const item of value) {
    nonempty(item);
    if (seen.has(item)) throw new Error("Duplicate identifier");
    seen.add(item);
  }
}

function integer(value: unknown, minimum?: number): asserts value is number {
  if (typeof value !== "number" || !Number.isSafeInteger(value) ||
      (minimum !== undefined && value < minimum)) {
    throw new Error("Expected a safe integer");
  }
}

function assertState(value: unknown): asserts value is State {
  object(value, ["parcels", "sleighs", "assignments", "failed", "loaded", "shipped"]);
  if (!Array.isArray(value.parcels) || !Array.isArray(value.sleighs)) {
    throw new Error("Expected parcel and sleigh arrays");
  }

  const parcels = new Map<string, number>();
  for (const parcel of value.parcels) {
    object(parcel, ["id", "destination", "weight", "priority"]);
    nonempty(parcel.id);
    nonempty(parcel.destination);
    integer(parcel.weight, 1);
    integer(parcel.priority);
    if (parcels.has(parcel.id)) throw new Error("Duplicate parcel");
    parcels.set(parcel.id, parcel.weight);
  }
  const remaining = new Map<string, number>();
  for (const sleigh of value.sleighs) {
    object(sleigh, ["id", "capacity", "destinations"]);
    nonempty(sleigh.id);
    integer(sleigh.capacity, 0);
    strings(sleigh.destinations);
    if (remaining.has(sleigh.id)) throw new Error("Duplicate sleigh");
    remaining.set(sleigh.id, sleigh.capacity);
  }

  strings(value.failed);
  strings(value.loaded);
  strings(value.shipped);
  const failed = new Set(value.failed);
  const loaded = new Set(value.loaded);
  for (const id of failed) if (!remaining.has(id)) throw new Error("Unknown failed sleigh");

  if (value.assignments === null || typeof value.assignments !== "object" || Array.isArray(value.assignments)) {
    throw new Error("Expected assignments object");
  }
  const assignments = value.assignments as Record<string, unknown>;
  for (const [parcelId, sleighId] of Object.entries(assignments)) {
    nonempty(parcelId);
    nonempty(sleighId);
    const weight = parcels.get(parcelId);
    const capacity = remaining.get(sleighId);
    if (weight === undefined || capacity === undefined) throw new Error("Unknown assignment reference");
    if (failed.has(sleighId) && !loaded.has(parcelId)) throw new Error("Assignment to failed sleigh");
    if (weight > capacity) throw new Error("Sleigh capacity exceeded");
    remaining.set(sleighId, capacity - weight);
  }
  for (const id of loaded) {
    if (!parcels.has(id) || !Object.hasOwn(assignments, id)) throw new Error("Invalid loaded parcel");
  }
  for (const id of value.shipped) {
    if (!loaded.has(id)) throw new Error("Invalid shipped parcel");
  }
}

export function save(state: State): string {
  return JSON.stringify(state);
}

export function load(serialized: string): State {
  const value: unknown = JSON.parse(serialized);
  assertState(value);
  return value;
}
