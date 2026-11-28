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

function hasKeys(value: unknown, keys: string[]): value is Record<string, unknown> {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return (prototype === Object.prototype || prototype === null)
    && Reflect.ownKeys(value).length === keys.length
    && keys.every((key) => Object.hasOwn(value, key));
}

function isEventArray(value: unknown): value is Event[] {
  if (!Array.isArray(value)) return false;
  const keys = Reflect.ownKeys(value);
  return keys.length === value.length + 1
    && keys.every((key) => key === "length" || (typeof key === "string"
      && /^(0|[1-9]\d*)$/.test(key) && Number(key) < value.length));
}

function assertEvent(value: unknown): asserts value is Event {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("Invalid event");
  }
  const event = value as Record<string, unknown>;
  const field = event.type === "break" ? "sleighId"
    : event.type === "load" || event.type === "ship" ? "parcelId" : undefined;
  if (field === undefined || !hasKeys(value, ["id", "type", field])
    || typeof event.id !== "string" || event.id.length === 0
    || typeof event[field] !== "string" || event[field].length === 0) {
    throw new Error("Invalid event");
  }
}

export function cloneState(state: State): State {
  return {
    parcels: state.parcels.map(({ id, destination, weight, priority }) =>
      ({ id, destination, weight, priority })),
    sleighs: state.sleighs.map(({ id, capacity, destinations }) =>
      ({ id, capacity, destinations: [...destinations] })),
    assignments: Object.fromEntries(
      Object.getOwnPropertyNames(state.assignments).map((id) => [id, state.assignments[id]!]),
    ),
    failed: [...state.failed],
    loaded: [...state.loaded],
    shipped: [...state.shipped],
  };
}

function cloneEvent(event: Event): Event {
  return event.type === "break"
    ? { id: event.id, type: event.type, sleighId: event.sleighId }
    : { id: event.id, type: event.type, parcelId: event.parcelId };
}

export function cloneJournal(journal: Journal): Journal {
  return { initial: cloneState(journal.initial), events: journal.events.map(cloneEvent) };
}

function sameEvent(a: Event, b: Event): boolean {
  if (a.id !== b.id || a.type !== b.type) return false;
  if (a.type === "break") return b.type === "break" && a.sleighId === b.sleighId;
  return b.type !== "break" && a.parcelId === b.parcelId;
}

function apply(state: State, event: Event): State {
  if (event.type === "break") return reassign(state, event.sleighId);

  const parcelId = event.parcelId;
  if (!state.parcels.some((parcel) => parcel.id === parcelId)
    || !Object.hasOwn(state.assignments, parcelId)
    || state.failed.includes(state.assignments[parcelId]!)
    || state.shipped.includes(parcelId)) {
    throw new Error("Event cannot be applied");
  }
  if (event.type === "load") {
    if (state.loaded.includes(parcelId)) throw new Error("Parcel already loaded");
    state.loaded.push(parcelId);
  } else {
    if (!state.loaded.includes(parcelId)) throw new Error("Parcel not loaded");
    state.shipped.push(parcelId);
  }
  return state;
}

export function replay(journal: Journal): State {
  if (!hasKeys(journal, ["initial", "events"]) || !isEventArray(journal.events)) {
    throw new Error("Invalid journal");
  }
  assertState(journal.initial);
  let state = cloneState(journal.initial);
  const seen = new Map<string, Event>();
  for (const event of journal.events) {
    assertEvent(event);
    const previous = seen.get(event.id);
    if (previous !== undefined) {
      if (!sameEvent(previous, event)) throw new Error("Conflicting event id");
      continue;
    }
    state = apply(state, event);
    seen.set(event.id, event);
  }
  return state;
}

export function append(journal: Journal, event: Event): Journal {
  replay(journal);
  assertEvent(event);
  const previous = journal.events.find((entry) => entry.id === event.id);
  if (previous !== undefined && !sameEvent(previous, event)) {
    throw new Error("Conflicting event id");
  }
  if (previous === undefined) replay({ initial: journal.initial, events: [...journal.events, event] });
  return {
    initial: cloneState(journal.initial),
    events: [...journal.events, ...(previous === undefined ? [event] : [])].map(cloneEvent),
  };
}
