import type { State } from "./rescue-types.js";
import { assertState } from "./rescue-validation.js";
import { cloneJournal, cloneState, replay, type Journal } from "./rescue-replay.js";

export { replay, append } from "./rescue-replay.js";
export type { Event, Journal } from "./rescue-replay.js";

export function save(state: State): string {
  assertState(state);
  return JSON.stringify(cloneState(state));
}

export function load(serialized: string): State {
  const value: unknown = JSON.parse(serialized);
  assertState(value);
  return value;
}

export function saveJournal(journal: Journal): string {
  replay(journal);
  return JSON.stringify(cloneJournal(journal));
}

export function loadJournal(serialized: string): Journal {
  const value: unknown = JSON.parse(serialized);
  replay(value as Journal);
  return value as Journal;
}
