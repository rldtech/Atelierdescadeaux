import { describe, expect, it } from "vitest";
import { validateGift } from "../src/rules/index.js";
import type { Rule } from "../src/rules/types.js";

const gift = { id: "g1", name: "Train", destination: "FR", weightKg: 1 };

describe("validateGift", () => {
  it("returns no error when no rule fails", () => {
    expect(validateGift(gift, [() => null])).toEqual([]);
  });

  it("collects errors in rule order", () => {
    const a: Rule = (g) => ({ code: "A", giftId: g.id, message: "a" });
    const b: Rule = (g) => ({ code: "B", giftId: g.id, message: "b" });
    expect(validateGift(gift, [a, b]).map((e) => e.code)).toEqual(["A", "B"]);
  });
});
