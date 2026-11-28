import type { State } from "./rescue-types.js";
import { assertState } from "./rescue-validation.js";
import { replay, type Journal } from "./rescue-replay.js";

export { replay, append } from "./rescue-replay.js";
export type { Event, Journal } from "./rescue-replay.js";

export function save(state: State): string {
  assertState(state);
  return JSON.stringify(state);
}

export function load(serialized: string): State {
  const state: unknown = JSON.parse(serialized);
  assertState(state);
  return state;
}

export function saveJournal(journal: Journal): string {
  replay(journal);
  return JSON.stringify(journal);
}

export function loadJournal(serialized: string): Journal {
  const journal: unknown = JSON.parse(serialized);
  replay(journal as Journal);
  return journal as Journal;
}
