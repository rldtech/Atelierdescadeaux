import type { State } from "./rescue-types";

function fail(): never {
  throw new Error("Invalid state");
}

function record(value: unknown): Record<string, unknown> {
  if (value === null || typeof value !== "object" || Array.isArray(value)) fail();
  const prototype = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null) fail();
  return value as Record<string, unknown>;
}

function fields(value: unknown, names: string[]): Record<string, unknown> {
  const obj = record(value);
  const keys = Reflect.ownKeys(obj);
  if (keys.length !== names.length || names.some((name) => !Object.hasOwn(obj, name))) fail();
  return obj;
}

function array(value: unknown): unknown[] {
  if (!Array.isArray(value)) fail();
  const keys = Reflect.ownKeys(value);
  if (keys.length !== value.length + 1
    || keys.some((key) => key !== "length" && (typeof key !== "string"
      || !/^(0|[1-9]\d*)$/.test(key) || Number(key) >= value.length))) fail();
  return value;
}

function id(value: unknown): string {
  if (typeof value !== "string" || value.length === 0) fail();
  return value;
}

function integer(value: unknown, minimum?: number): number {
  if (typeof value !== "number" || !Number.isSafeInteger(value)
    || (minimum !== undefined && value < minimum)) fail();
  return value;
}

function idSet(value: unknown): Set<string> {
  const result = new Set<string>();
  for (const element of array(value)) {
    const identifier = id(element);
    if (result.has(identifier)) fail();
    result.add(identifier);
  }
  return result;
}

export function assertState(value: unknown): asserts value is State {
  const state = fields(value, ["parcels", "sleighs", "assignments", "failed", "loaded", "shipped"]);
  const parcels = new Map<string, { destination: string; weight: number }>();
  for (const item of array(state.parcels)) {
    const parcel = fields(item, ["id", "destination", "weight", "priority"]);
    const identifier = id(parcel.id);
    if (parcels.has(identifier)) fail();
    parcels.set(identifier, { destination: id(parcel.destination), weight: integer(parcel.weight, 1) });
    integer(parcel.priority);
  }
  const sleighs = new Map<string, { remaining: number; destinations: Set<string> }>();
  for (const item of array(state.sleighs)) {
    const sleigh = fields(item, ["id", "capacity", "destinations"]);
    const identifier = id(sleigh.id);
    if (sleighs.has(identifier)) fail();
    sleighs.set(identifier, {
      remaining: integer(sleigh.capacity, 0),
      destinations: idSet(sleigh.destinations),
    });
  }

  const failed = idSet(state.failed);
  const loaded = idSet(state.loaded);
  const shipped = idSet(state.shipped);
  for (const identifier of failed) if (!sleighs.has(identifier)) fail();
  for (const identifier of loaded) if (!parcels.has(identifier)) fail();
  for (const identifier of shipped) if (!loaded.has(identifier)) fail();

  const assignments = record(state.assignments);
  for (const key of Reflect.ownKeys(assignments)) {
    if (typeof key !== "string") fail();
    const parcel = parcels.get(key);
    const sleighId = id(assignments[key]);
    const sleigh = sleighs.get(sleighId);
    if (!parcel || !sleigh) fail();
    if ((failed.has(sleighId) && !loaded.has(key))
      || !sleigh.destinations.has(parcel.destination)
      || parcel.weight > sleigh.remaining) fail();
    sleigh.remaining -= parcel.weight;
  }
  for (const identifier of loaded) if (!Object.hasOwn(assignments, identifier)) fail();
}
