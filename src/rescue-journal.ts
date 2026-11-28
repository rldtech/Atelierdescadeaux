import type { State } from "./rescue-types.js";
import { assertState } from "./rescue-validation.js";
import { replay } from "./rescue-replay.js";
import type { Event, Journal } from "./rescue-replay.js";

export { append, replay } from "./rescue-replay.js";
export type { Event, Journal } from "./rescue-replay.js";

function snapshot(state: State): State {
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

function snapshotEvent(event: Event): Event {
  return event.type === "break"
    ? { id: event.id, type: event.type, sleighId: event.sleighId }
    : { id: event.id, type: event.type, parcelId: event.parcelId };
}

export function save(state: State): string {
  assertState(state);
  return JSON.stringify(snapshot(state));
}

export function load(serialized: string): State {
  if (typeof serialized !== "string") throw new Error("Expected JSON text");
  const value: unknown = JSON.parse(serialized);
  assertState(value);
  return value;
}

export function saveJournal(journal: Journal): string {
  replay(journal);
  return JSON.stringify({
    initial: snapshot(journal.initial),
    events: journal.events.map(snapshotEvent),
  });
}

export function loadJournal(serialized: string): Journal {
  if (typeof serialized !== "string") throw new Error("Expected JSON text");
  const value: unknown = JSON.parse(serialized);
  replay(value as Journal);
  return value as Journal;
}
