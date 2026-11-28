import { describe, expect, it } from "vitest";
import { maxWeightRule, MAX_WEIGHT_KG } from "../../src/rules/maxWeight.js";
import { validateGift } from "../../src/rules/index.js";

const gift = { id: "g1", name: "Train", destination: "FR", weightKg: 30 };

describe("maxWeightRule", () => {
  it("accepts a gift at the limit", () => {
    expect(MAX_WEIGHT_KG).toBe(30);
    expect(maxWeightRule(gift)).toBeNull();
  });

  it("rejects a gift above the limit", () => {
    const error = maxWeightRule({ ...gift, weightKg: 30.01 });
    expect(error).toMatchObject({ code: "MAX_WEIGHT", giftId: gift.id });
    expect(error?.message).toContain("30");
  });

  it("collects both default errors in the specified order", () => {
    const errors = validateGift({ ...gift, weightKg: 40, destination: "XX" });
    expect(errors.map((error) => error.code)).toEqual([
      "MAX_WEIGHT",
      "DESTINATION_NOT_ALLOWED",
    ]);
  });
});
