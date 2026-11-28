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

function assertEvent(value: unknown): asserts value is Event {
  if (value === null || typeof value !== "object" || Array.isArray(value) ||
      (Object.getPrototypeOf(value) !== Object.prototype && Object.getPrototypeOf(value) !== null)) {
    throw new Error("Invalid event");
  }
  const event = value as Record<string, unknown>;
  const field = event.type === "break" ? "sleighId" :
    event.type === "load" || event.type === "ship" ? "parcelId" : undefined;
  if (!field || Reflect.ownKeys(event).length !== 3 ||
      !Object.hasOwn(event, "id") || !Object.hasOwn(event, "type") || !Object.hasOwn(event, field) ||
      typeof event.id !== "string" || !event.id ||
      typeof event[field] !== "string" || !event[field]) {
    throw new Error("Invalid event");
  }
}

function sameEvent(a: Event, b: Event): boolean {
  if (a.type !== b.type) return false;
  if (a.type === "break") return b.type === "break" && a.sleighId === b.sleighId;
  return b.type !== "break" && a.parcelId === b.parcelId;
}

function assertJournal(value: unknown): asserts value is Journal {
  if (value === null || typeof value !== "object" || Array.isArray(value) ||
      (Object.getPrototypeOf(value) !== Object.prototype && Object.getPrototypeOf(value) !== null) ||
      Reflect.ownKeys(value).length !== 2 ||
      !Object.hasOwn(value, "initial") || !Object.hasOwn(value, "events")) {
    throw new Error("Invalid journal");
  }
  const journal = value as Record<string, unknown>;
  assertState(journal.initial);
  if (!Array.isArray(journal.events)) throw new Error("Invalid events");
  for (const event of journal.events) assertEvent(event);
}

function copyState(state: State): State {
  return {
    parcels: state.parcels.map((parcel) => ({ ...parcel })),
    sleighs: state.sleighs.map((sleigh) => ({ ...sleigh, destinations: [...sleigh.destinations] })),
    assignments: Object.fromEntries(Object.entries(state.assignments)),
    failed: [...state.failed],
    loaded: [...state.loaded],
    shipped: [...state.shipped],
  };
}

export function replay(journal: Journal): State {
  assertJournal(journal);
  let state = copyState(journal.initial);
  const seen = new Map<string, Event>();
  for (const event of journal.events) {
    const previous = seen.get(event.id);
    if (previous) {
      if (!sameEvent(previous, event)) throw new Error("Conflicting event id");
      continue;
    }
    seen.set(event.id, event);
    if (event.type === "break") {
      state = reassign(state, event.sleighId);
      continue;
    }
    if (!state.parcels.some((parcel) => parcel.id === event.parcelId) ||
        !Object.hasOwn(state.assignments, event.parcelId)) {
      throw new Error("Unknown or unassigned parcel");
    }
    const sleighId = state.assignments[event.parcelId]!;
    if (state.failed.includes(sleighId) || state.shipped.includes(event.parcelId)) {
      throw new Error("Parcel cannot be processed");
    }
    if (event.type === "load") {
      if (state.loaded.includes(event.parcelId)) throw new Error("Parcel already loaded");
      state.loaded.push(event.parcelId);
    } else {
      if (!state.loaded.includes(event.parcelId)) throw new Error("Parcel not loaded");
      state.shipped.push(event.parcelId);
    }
  }
  return state;
}

export function append(journal: Journal, event: Event): Journal {
  replay(journal);
  assertEvent(event);
  const previous = journal.events.find((item) => item.id === event.id);
  if (previous && !sameEvent(previous, event)) throw new Error("Conflicting event id");
  const result: Journal = {
    initial: copyState(journal.initial),
    events: journal.events.map((item) => ({ ...item })),
  };
  if (!previous) {
    result.events.push({ ...event });
    replay(result);
  }
  return result;
}
