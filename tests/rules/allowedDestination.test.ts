import { describe, expect, it } from "vitest";
import { allowedDestinationRule } from "../../src/rules/allowedDestination.js";

const gift = { id: "g1", name: "Train", destination: "FR", weightKg: 1 };

describe("allowedDestinationRule", () => {
  it.each(["FR", "BE", "DE", "ES", "IT", "GB", "CA", "US", "JP", " fr "])(
    "accepts destination %j",
    (destination) => {
      expect(allowedDestinationRule({ ...gift, destination })).toBeNull();
    },
  );

  it.each(["XX", "", "  xx  "])("rejects destination %j", (destination) => {
    const error = allowedDestinationRule({ ...gift, destination });
    expect(error).toMatchObject({ code: "DESTINATION_NOT_ALLOWED", giftId: gift.id });
    expect(error?.message).toContain(`"${destination}"`);
  });
});
