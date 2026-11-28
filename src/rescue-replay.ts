import { reassign } from "./rescue-engine.js";
import type { State } from "./rescue-types.js";
import { assertState } from "./rescue-validation.js";

export type Event =
  | { id: string; type: "break"; sleighId: string }
  | { id: string; type: "load"; parcelId: string }
  | { id: string; type: "ship"; parcelId: string };

export interface Journal {
  initial: State;
  events: Event[];
}

function assertObject(value: unknown, keys: string[]): asserts value is Record<string, unknown> {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("Expected an object");
  }
  const prototype = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null) {
    throw new Error("Expected a plain object");
  }
  const actual = Reflect.ownKeys(value);
  if (actual.length !== keys.length || keys.some((key) => !Object.hasOwn(value, key))) {
    throw new Error("Unexpected or missing fields");
  }
}

function assertEvent(value: unknown): asserts value is Event {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("Expected an event");
  }
  const type = (value as Record<string, unknown>).type;
  if (type !== "break" && type !== "load" && type !== "ship") {
    throw new Error("Unknown event type");
  }
  const target = type === "break" ? "sleighId" : "parcelId";
  assertObject(value, ["id", "type", target]);
  if (typeof value.id !== "string" || value.id.length === 0 ||
      typeof value[target] !== "string" || value[target].length === 0) {
    throw new Error("Invalid event identifier");
  }
}

function copyState(state: State): State {
  return {
    parcels: state.parcels.map(({ id, destination, weight, priority }) => ({
      id, destination, weight, priority,
    })),
    sleighs: state.sleighs.map(({ id, capacity, destinations }) => ({
      id, capacity, destinations: [...destinations],
    })),
    assignments: Object.fromEntries(
      Object.getOwnPropertyNames(state.assignments).map((id) => [id, state.assignments[id]!]),
    ),
    failed: [...state.failed],
    loaded: [...state.loaded],
    shipped: [...state.shipped],
  };
}

function copyEvent(event: Event): Event {
  return event.type === "break"
    ? { id: event.id, type: event.type, sleighId: event.sleighId }
    : { id: event.id, type: event.type, parcelId: event.parcelId };
}

function sameEvent(a: Event, b: Event): boolean {
  if (a.type !== b.type) return false;
  if (a.type === "break" && b.type === "break") return a.sleighId === b.sleighId;
  return a.type !== "break" && b.type !== "break" && a.parcelId === b.parcelId;
}

function applyEvent(state: State, event: Event): State {
  if (event.type === "break") return reassign(state, event.sleighId);

  const parcelId = event.parcelId;
  if (!state.parcels.some((parcel) => parcel.id === parcelId) ||
      !Object.hasOwn(state.assignments, parcelId)) {
    throw new Error("Parcel is unknown or unassigned");
  }
  const sleighId = state.assignments[parcelId];
  if (sleighId === undefined || state.failed.includes(sleighId)) {
    throw new Error("Parcel is assigned to a failed sleigh");
  }
  if (event.type === "load") {
    if (state.loaded.includes(parcelId) || state.shipped.includes(parcelId)) {
      throw new Error("Parcel is already loaded or shipped");
    }
    state.loaded.push(parcelId);
  } else {
    if (!state.loaded.includes(parcelId) || state.shipped.includes(parcelId)) {
      throw new Error("Parcel cannot be shipped");
    }
    state.shipped.push(parcelId);
  }
  return state;
}

export function replay(journal: Journal): State {
  assertObject(journal, ["initial", "events"]);
  assertState(journal.initial);
  if (!Array.isArray(journal.events)) throw new Error("Expected an event array");

  let state = copyState(journal.initial);
  const seen = new Map<string, Event>();
  for (const event of journal.events) {
    assertEvent(event);
    const previous = seen.get(event.id);
    if (previous !== undefined) {
      if (!sameEvent(previous, event)) throw new Error("Conflicting event identifier");
      continue;
    }
    state = applyEvent(state, event);
    seen.set(event.id, event);
  }
  return state;
}

export function append(journal: Journal, event: Event): Journal {
  replay(journal);
  assertEvent(event);
  const previous = journal.events.find((item) => item.id === event.id);
  if (previous !== undefined && !sameEvent(previous, event)) {
    throw new Error("Conflicting event identifier");
  }
  const result: Journal = {
    initial: copyState(journal.initial),
    events: journal.events.map(copyEvent),
  };
  if (previous === undefined) {
    result.events.push(copyEvent(event));
    replay(result);
  }
  return result;
}
