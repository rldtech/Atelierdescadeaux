import type { State } from "./rescue-types";

function invalid(): never {
  throw new Error("Invalid rescue state");
}

function object(value: unknown): Record<string, unknown> {
  if (value === null || typeof value !== "object" || Array.isArray(value)) invalid();
  return value as Record<string, unknown>;
}

function fields(value: unknown, expected: string[]): Record<string, unknown> {
  const result = object(value);
  const keys = Object.keys(result);
  if (keys.length !== expected.length || expected.some((key) => !Object.hasOwn(result, key))) {
    invalid();
  }
  return result;
}

function id(value: unknown): string {
  if (typeof value !== "string" || value.length === 0) invalid();
  return value;
}

function integer(value: unknown, minimum?: number): number {
  if (typeof value !== "number" || !Number.isSafeInteger(value) ||
      (minimum !== undefined && value < minimum)) invalid();
  return value;
}

function array(value: unknown): unknown[] {
  if (!Array.isArray(value)) invalid();
  return value;
}

export function assertState(value: unknown): asserts value is State {
  const state = fields(value, ["parcels", "sleighs", "assignments", "failed", "loaded", "shipped"]);
  const parcels = new Map<string, number>();
  for (const raw of array(state.parcels)) {
    const parcel = fields(raw, ["id", "destination", "weight", "priority"]);
    const parcelId = id(parcel.id);
    id(parcel.destination);
    const weight = integer(parcel.weight, 1);
    integer(parcel.priority);
    if (parcels.has(parcelId)) invalid();
    parcels.set(parcelId, weight);
  }

  const remaining = new Map<string, number>();
  for (const raw of array(state.sleighs)) {
    const sleigh = fields(raw, ["id", "capacity", "destinations"]);
    const sleighId = id(sleigh.id);
    const capacity = integer(sleigh.capacity, 0);
    if (array(sleigh.destinations).length !== 0 || remaining.has(sleighId)) invalid();
    remaining.set(sleighId, capacity);
  }

  const failed = new Set<string>();
  for (const raw of array(state.failed)) {
    const sleighId = id(raw);
    if (!remaining.has(sleighId) || failed.has(sleighId)) invalid();
    failed.add(sleighId);
  }
  if (array(state.loaded).length !== 0 || array(state.shipped).length !== 0) invalid();

  for (const [parcelId, rawSleighId] of Object.entries(object(state.assignments))) {
    const sleighId = id(rawSleighId);
    const weight = parcels.get(parcelId);
    const capacity = remaining.get(sleighId);
    if (weight === undefined || capacity === undefined || failed.has(sleighId) || weight > capacity) {
      invalid();
    }
    remaining.set(sleighId, capacity - weight);
  }
}
