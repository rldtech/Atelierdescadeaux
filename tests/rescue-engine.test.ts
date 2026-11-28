import { describe, expect, it } from "vitest";
import { reassign } from "../src/rescue-engine.js";
import { assertState } from "../src/rescue-validation.js";
import type { State } from "../src/rescue-types.js";

function state(): State {
  return {
    parcels: [
      { id: "loaded", destination: "FR", weight: 2, priority: 100 },
      { id: "released", destination: "FR", weight: 3, priority: 2 },
      { id: "b", destination: "FR", weight: 2, priority: 5 },
      { id: "a", destination: "FR", weight: 2, priority: 5 },
      { id: "other", destination: "DE", weight: 2, priority: 8 },
      { id: "kept", destination: "FR", weight: 1, priority: 0 },
    ],
    sleighs: [
      { id: "z", capacity: 10, destinations: ["FR"] },
      { id: "broken", capacity: 5, destinations: ["FR"] },
      { id: "a", capacity: 5, destinations: ["FR"] },
      { id: "d", capacity: 2, destinations: ["DE"] },
    ],
    assignments: { loaded: "broken", released: "broken", kept: "a" },
    failed: [],
    loaded: ["loaded"],
    shipped: ["loaded"],
  };
}

describe("reassign", () => {
  it("keeps loaded parcels and existing assignments, then assigns all candidates in priority order", () => {
    const original = state();
    const before = structuredClone(original);
    const result = reassign(original, "broken");
    expect(result.assignments).toEqual({
      loaded: "broken", kept: "a", other: "d", a: "a", b: "a", released: "z",
    });
    expect(result.failed).toEqual(["broken"]);
    expect(original).toEqual(before);
    expect(result.parcels).toEqual(original.parcels);
    expect(result.sleighs).toEqual(original.sleighs);
    assertState(result);
    result.parcels[0]!.id = "changed";
    result.sleighs[0]!.destinations.push("DE");
    result.loaded.push("new");
    result.assignments.loaded = "z";
    expect(original).toEqual(before);
  });

  it("does not reconsider unassigned parcels on a repeated failure and returns a deep copy", () => {
    const original = state();
    original.failed = ["broken"];
    delete original.assignments.released;
    const result = reassign(original, "broken");
    expect(result).toEqual(original);
    expect(result).not.toBe(original);
    expect(result.parcels[0]).not.toBe(original.parcels[0]);
    expect(result.sleighs[0]!.destinations).not.toBe(original.sleighs[0]!.destinations);
    expect(result.assignments).not.toBe(original.assignments);
  });

  it("leaves unserviceable and overweight parcels unassigned and rejects unknown sleighs", () => {
    const original = state();
    original.parcels.push(
      { id: "missing", destination: "XX", weight: 1, priority: 999 },
      { id: "heavy", destination: "DE", weight: 3, priority: 998 },
    );
    const result = reassign(original, "broken");
    expect(result.assignments).not.toHaveProperty("missing");
    expect(result.assignments).not.toHaveProperty("heavy");
    expect(() => reassign(original, "unknown")).toThrow();
  });

  it("uses JavaScript lexical order and handles special object keys", () => {
    const original: State = {
      parcels: [{ id: "__proto__", destination: "FR", weight: 1, priority: 0 }],
      sleighs: [
        { id: "é", capacity: 1, destinations: ["FR"] },
        { id: "Z", capacity: 1, destinations: ["FR"] },
        { id: "broken", capacity: 0, destinations: [] },
      ],
      assignments: {}, failed: [], loaded: [], shipped: [],
    };
    const result = reassign(original, "broken");
    expect(Object.hasOwn(result.assignments, "__proto__")).toBe(true);
    expect(result.assignments["__proto__"]).toBe("Z");
    assertState(result);
  });

  it("preserves non-enumerable state fields and assignments, including on repeated failures", () => {
    const hideFields = (value: object) => {
      for (const key of Object.getOwnPropertyNames(value)) {
        Object.defineProperty(value, key, { enumerable: false });
      }
    };
    const original = state();
    for (const parcel of original.parcels) hideFields(parcel);
    for (const sleigh of original.sleighs) hideFields(sleigh);
    hideFields(original.assignments);
    hideFields(original);
    assertState(original);

    const result = reassign(original, "broken");
    expect(result.parcels[0]).toEqual({ id: "loaded", destination: "FR", weight: 2, priority: 100 });
    expect(result.sleighs[1]).toEqual({ id: "broken", capacity: 5, destinations: ["FR"] });
    expect(result.assignments).toEqual({
      loaded: "broken", kept: "a", other: "d", a: "a", b: "a", released: "z",
    });
    expect(original.assignments.released).toBe("broken");
    expect(Object.getOwnPropertyDescriptor(original.assignments, "loaded")!.enumerable).toBe(false);
    assertState(result);

    for (const parcel of result.parcels) hideFields(parcel);
    for (const sleigh of result.sleighs) hideFields(sleigh);
    hideFields(result.assignments);
    const repeated = reassign(result, "broken");
    expect(repeated.assignments).toEqual({
      loaded: "broken", kept: "a", other: "d", a: "a", b: "a", released: "z",
    });
    expect(repeated.parcels[0]).toEqual({ id: "loaded", destination: "FR", weight: 2, priority: 100 });
    expect(repeated.parcels[0]).not.toBe(result.parcels[0]);
    assertState(repeated);
  });
});
