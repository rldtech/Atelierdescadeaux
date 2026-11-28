import { describe, expect, it } from "vitest";
import { validateGift } from "../../src/rules/index.js";
import { MAX_WEIGHT_KG, maxWeightRule } from "../../src/rules/maxWeight.js";

const gift = { id: "g1", name: "Train", destination: "FR", weightKg: 1 };

describe("maxWeightRule", () => {
  it("accepts weights below and exactly at the limit", () => {
    expect(maxWeightRule({ ...gift, weightKg: 29 })).toBeNull();
    expect(maxWeightRule({ ...gift, weightKg: 30 })).toBeNull();
  });

  it("rejects weights above the limit with an identified, informative error", () => {
    const error = maxWeightRule({ ...gift, id: "heavy-gift", weightKg: 30.01 });
    expect(error).toMatchObject({ code: "MAX_WEIGHT", giftId: "heavy-gift" });
    expect(error?.message).toContain(String(MAX_WEIGHT_KG));
    expect(error?.message.trim()).not.toBe("");
  });
});

describe("default validation rules", () => {
  it("reports weight before destination when both rules fail", () => {
    const errors = validateGift({ ...gift, weightKg: 40, destination: "XX" });
    expect(errors.map(({ code }) => code)).toEqual([
      "MAX_WEIGHT",
      "DESTINATION_NOT_ALLOWED",
    ]);
    expect(errors.map(({ giftId }) => giftId)).toEqual(["g1", "g1"]);
  });
});
