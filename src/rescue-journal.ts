import type { State } from "./rescue-types";
import { assertState } from "./rescue-validation";
import { replay, type Journal } from "./rescue-replay";

export { replay, append } from "./rescue-replay";
export type { Event, Journal } from "./rescue-replay";

export function save(state: State): string {
  assertState(state);
  return JSON.stringify(state);
}

export function load(serialized: string): State {
  const value: unknown = JSON.parse(serialized);
  assertState(value);
  return value;
}

export function saveJournal(journal: Journal): string {
  replay(journal);
  return JSON.stringify(journal);
}

export function loadJournal(serialized: string): Journal {
  const value: unknown = JSON.parse(serialized);
  replay(value as Journal);
  return value as Journal;
}
