import { reassign } from "./rescue-engine";
import type { State } from "./rescue-types";
import { assertState } from "./rescue-validation";

export type Event =
  | { id: string; type: "break"; sleighId: string }
  | { id: string; type: "load"; parcelId: string }
  | { id: string; type: "ship"; parcelId: string };

export interface Journal {
  initial: State;
  events: Event[];
}

function assertEvent(value: unknown): asserts value is Event {
  if (value === null || typeof value !== "object" || Array.isArray(value)) throw new Error("Invalid event");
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
  if (a.type === "break" && b.type === "break") return a.sleighId === b.sleighId;
  if (a.type !== "break" && b.type !== "break") return a.parcelId === b.parcelId;
  return false;
}

export function replay(journal: Journal): State {
  if (journal === null || typeof journal !== "object" || Array.isArray(journal) ||
      Reflect.ownKeys(journal).length !== 2 || !Object.hasOwn(journal, "initial") ||
      !Object.hasOwn(journal, "events") || !Array.isArray(journal.events)) {
    throw new Error("Invalid journal");
  }
  assertState(journal.initial);
  let state: State = {
    parcels: journal.initial.parcels.map((parcel) => ({ ...parcel })),
    sleighs: journal.initial.sleighs.map((sleigh) => ({ ...sleigh, destinations: [...sleigh.destinations] })),
    assignments: { ...journal.initial.assignments },
    failed: [...journal.initial.failed],
    loaded: [...journal.initial.loaded],
    shipped: [...journal.initial.shipped],
  };
  const seen = new Map<string, Event>();
  for (const event of journal.events) {
    assertEvent(event);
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
        !Object.hasOwn(state.assignments, event.parcelId) ||
        state.failed.includes(state.assignments[event.parcelId]!)) {
      throw new Error("Parcel is not assigned to an operational sleigh");
    }
    if (event.type === "load") {
      if (state.loaded.includes(event.parcelId) || state.shipped.includes(event.parcelId)) {
        throw new Error("Parcel already loaded");
      }
      state.loaded.push(event.parcelId);
    } else {
      if (!state.loaded.includes(event.parcelId) || state.shipped.includes(event.parcelId)) {
        throw new Error("Parcel cannot be shipped");
      }
      state.shipped.push(event.parcelId);
    }
  }
  return state;
}

export function append(journal: Journal, event: Event): Journal {
  replay(journal);
  assertEvent(event);
  const updated: Journal = { initial: journal.initial, events: [...journal.events, event] };
  replay(updated);
  return JSON.parse(JSON.stringify(updated)) as Journal;
}
