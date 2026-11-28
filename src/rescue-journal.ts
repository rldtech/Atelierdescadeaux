import type { State } from "./rescue-types.js";
import { assertState } from "./rescue-validation.js";

export function save(state: State): string {
  return JSON.stringify(state);
}

export function load(serialized: string): State {
  const state: unknown = JSON.parse(serialized);
  assertState(state);
  return state;
}
