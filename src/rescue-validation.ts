import type { State } from "./rescue-types.js";

function invalid(): never {
  throw new Error("Invalid rescue state");
}

function record(value: unknown): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) invalid();
  const prototype = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null) invalid();
  for (const key of Reflect.ownKeys(value)) {
    if (typeof key !== "string") invalid();
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    if (!descriptor || !descriptor.enumerable || !("value" in descriptor)) invalid();
  }
  return value as Record<string, unknown>;
}

function exact(value: unknown, keys: string[]): Record<string, unknown> {
  const object = record(value);
  const actual = Object.keys(object);
  if (actual.length !== keys.length || keys.some((key) => !Object.hasOwn(object, key))) invalid();
  return object;
}

function array(value: unknown): unknown[] {
  if (!Array.isArray(value)) invalid();
  const keys = Reflect.ownKeys(value);
  if (keys.length !== value.length + 1) invalid();
  for (let i = 0; i < value.length; i++) {
    const descriptor = Object.getOwnPropertyDescriptor(value, String(i));
    if (!descriptor || !descriptor.enumerable || !("value" in descriptor)) invalid();
  }
  return value;
}

function text(value: unknown): string {
  if (typeof value !== "string" || value.length === 0) invalid();
  return value;
}

function integer(value: unknown, minimum?: number): number {
  if (typeof value !== "number" || !Number.isSafeInteger(value)
    || (minimum !== undefined && value < minimum)) invalid();
  return value;
}

function uniqueStrings(value: unknown): Set<string> {
  const result = new Set<string>();
  for (const item of array(value)) {
    const id = text(item);
    if (result.has(id)) invalid();
    result.add(id);
  }
  return result;
}

export function assertState(value: unknown): asserts value is State {
  const state = exact(value, ["parcels", "sleighs", "assignments", "failed", "loaded", "shipped"]);
  const parcels = new Map<string, number>();
  for (const item of array(state.parcels)) {
    const parcel = exact(item, ["id", "destination", "weight", "priority"]);
    const id = text(parcel.id);
    text(parcel.destination);
    const weight = integer(parcel.weight, 1);
    integer(parcel.priority);
    if (parcels.has(id)) invalid();
    parcels.set(id, weight);
  }

  const remaining = new Map<string, number>();
  for (const item of array(state.sleighs)) {
    const sleigh = exact(item, ["id", "capacity", "destinations"]);
    const id = text(sleigh.id);
    const capacity = integer(sleigh.capacity, 0);
    uniqueStrings(sleigh.destinations);
    if (remaining.has(id)) invalid();
    remaining.set(id, capacity);
  }

  const failed = uniqueStrings(state.failed);
  for (const id of failed) if (!remaining.has(id)) invalid();
  if (uniqueStrings(state.loaded).size !== 0 || uniqueStrings(state.shipped).size !== 0) invalid();

  for (const [parcelId, rawSleighId] of Object.entries(record(state.assignments))) {
    const sleighId = text(rawSleighId);
    const weight = parcels.get(parcelId);
    const capacity = remaining.get(sleighId);
    if (weight === undefined || capacity === undefined || failed.has(sleighId) || weight > capacity) invalid();
    remaining.set(sleighId, capacity - weight);
  }
}
