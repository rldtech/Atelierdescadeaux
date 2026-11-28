import { describe, expect, it } from "vitest";
import { assignPermits } from "../src/tour/permits";
import { planRoute } from "../src/tour/route";
import { makeInvoice } from "../src/tour/invoice";
import { priceFuel } from "../src/tour/fuel";
import { packGifts } from "../src/tour/packing";
import { applyVouchers } from "../src/tour/vouchers";
import { calculateTolls } from "../src/tour/tolls";
import { allocateRations } from "../src/tour/rations";

describe("tour lot C", () => {
  it("chooses permits by expiry then id and preserves input and crossing order", () => {
    const permits = Object.freeze([
      Object.freeze({ id: "z", zone: "N", beginsDay: 1, endsDay: 3, entries: 1 }),
      Object.freeze({ id: "a", zone: "N", beginsDay: 1, endsDay: 3, entries: 1 }),
      Object.freeze({ id: "b", zone: "N", beginsDay: 1, endsDay: 4, entries: 0 }),
    ]) as unknown as Parameters<typeof assignPermits>[0];
    expect(assignPermits(permits, [
      { id: "a", zone: "N", day: 3 }, { id: "2", zone: "N", day: 3 },
      { id: "3", zone: "N", day: 3 }, { id: "4", zone: "N", day: 4 },
    ])).toEqual({ ok: true, value: {
      crossings: [{ crossingId: "a", permitId: "a" }, { crossingId: "2", permitId: "z" }],
      rejected: ["3", "4"],
      remaining: [{ permitId: "z", entries: 0 }, { permitId: "a", entries: 0 }, { permitId: "b", entries: 0 }],
    } });
  });

  it("plans route with waiting, distance tie-breaks and sorted skipped stops", () => {
    expect(planRoute([
      { id: "z", x: 2, y: 0, opensAt: 10, closesAt: 20, serviceMinutes: 1 },
      { id: "a", x: 1, y: 0, opensAt: 10, closesAt: 11, serviceMinutes: 1 },
      { id: "q", x: 100, y: 0, opensAt: 0, closesAt: 0, serviceMinutes: 0 },
      { id: "b", x: 1, y: 0, opensAt: 10, closesAt: 10, serviceMinutes: 0 },
    ], 0, 0, 0)).toEqual({ ok: true, value: {
      visits: [{ id: "a", arrival: 1, start: 10, departure: 11 }, { id: "z", arrival: 12, start: 12, departure: 13 }],
      skipped: ["b", "q"], finishAt: 13, distance: 2,
    } });
  });

  it("rounds invoice discounts and taxes per line and applies limit after validation", () => {
    expect(makeInvoice([
      { id: "a", quantity: 1, unitCents: 5, discountPercent: 10, taxPercent: 50 },
      { id: "b", quantity: 1, unitCents: 1, discountPercent: 0, taxPercent: 50 },
    ])).toEqual({ ok: true, value: { lines: [
      { id: "a", netCents: 4, taxCents: 2, totalCents: 6 },
      { id: "b", netCents: 1, taxCents: 1, totalCents: 2 },
    ], netCents: 5, taxCents: 3, totalCents: 8 } });
    expect(makeInvoice([{ id: "a", quantity: 1000, unitCents: 1000000, discountPercent: 0, taxPercent: 1 }]))
      .toEqual({ ok: false, code: "LIMIT_EXCEEDED" });
  });

  it("rounds fuel independently and doubles consumption below zero", () => {
    expect(priceFuel([
      { id: "a", distanceKm: 1, loadKg: 0, terrain: "flat", temperatureC: 0 },
      { id: "b", distanceKm: 1, loadKg: 401, terrain: "flat", temperatureC: -1 },
    ], 7)).toEqual({ ok: true, value: {
      legs: [{ id: "a", units: 1, costCents: 7 }, { id: "b", units: 2, costCents: 14 }],
      totalUnits: 3, totalCostCents: 21,
    } });
    expect(priceFuel([{ id: "a", distanceKm: 10000, loadKg: 10000, terrain: "mountains", temperatureC: -80 }], 100000))
      .toEqual({ ok: false, code: "LIMIT_EXCEEDED" });
  });

  it("packs by priority and box id while respecting both capacities", () => {
    expect(packGifts([
      { id: "b", weightGrams: 2, volumeCm3: 1, priority: 1 },
      { id: "a", weightGrams: 1, volumeCm3: 2, priority: 1 },
      { id: "c", weightGrams: 2, volumeCm3: 2, priority: 0 },
    ], [
      { id: "z", maxWeightGrams: 2, maxVolumeCm3: 2 },
      { id: "a", maxWeightGrams: 2, maxVolumeCm3: 2 },
    ])).toEqual({ ok: true, value: {
      packed: [{ giftId: "a", boxId: "a" }, { giftId: "b", boxId: "z" }],
      unpacked: ["c"], boxes: [{ id: "z", weightGrams: 2, volumeCm3: 1 }, { id: "a", weightGrams: 1, volumeCm3: 2 }],
    } });
  });

  it("uses only positive voucher discounts and resolves ties by id", () => {
    expect(applyVouchers([
      { id: "z", percent: 50, limitCents: 100, startsDay: 1, endsDay: 1, uses: 1 },
      { id: "a", percent: 50, limitCents: 100, startsDay: 1, endsDay: 1, uses: 1 },
    ], [
      { id: "zero", amountCents: 1, day: 1 }, { id: "a", amountCents: 101, day: 1 },
      { id: "next", amountCents: 101, day: 1 }, { id: "late", amountCents: 101, day: 2 },
    ])).toEqual({ ok: true, value: { orders: [
      { id: "zero", voucherId: null, discountCents: 0 }, { id: "a", voucherId: "a", discountCents: 50 },
      { id: "next", voucherId: "z", discountCents: 50 }, { id: "late", voucherId: null, discountCents: 0 },
    ], totalDiscountCents: 100, remaining: [{ id: "z", uses: 0 }, { id: "a", uses: 0 }] } });
  });

  it("caps tolls independently per day without charging exempt passages", () => {
    expect(calculateTolls([
      { id: "a", day: 1, amountCents: 80, exempt: false },
      { id: "b", day: 1, amountCents: 100, exempt: true },
      { id: "c", day: 2, amountCents: 80, exempt: false },
      { id: "d", day: 1, amountCents: 80, exempt: false },
    ], 100)).toEqual({ ok: true, value: { passages: [
      { id: "a", chargedCents: 80 }, { id: "b", chargedCents: 0 },
      { id: "c", chargedCents: 80 }, { id: "d", chargedCents: 20 },
    ], totalCents: 180 } });
  });

  it("rejects rations below minimum without consuming stock and then allows partial fulfilment", () => {
    expect(allocateRations([
      { id: "z", quantity: 5, minimum: 5, priority: 2 },
      { id: "a", quantity: 5, minimum: 2, priority: 1 },
      { id: "b", quantity: 3, minimum: 1, priority: 0 },
    ], 3)).toEqual({ ok: true, value: { fulfilled: [{ id: "a", quantity: 3 }], rejected: ["z", "b"], remaining: 0 } });
  });

  it("validates all inputs before duplicate and arithmetic errors", () => {
    const item = { id: "x", quantity: 1000, unitCents: 1000000, discountPercent: 0, taxPercent: 100 };
    expect(makeInvoice([item, item, { ...item, id: "bad", quantity: 0 }])).toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(makeInvoice([item, item])).toEqual({ ok: false, code: "DUPLICATE_ID" });
    expect(assignPermits([
      { id: "x", zone: "A", beginsDay: 0, endsDay: 1, entries: 1 },
      { id: "x", zone: "A", beginsDay: 0, endsDay: 1, entries: 1 },
    ], [{ id: "bad", zone: " ", day: 0 }])).toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(packGifts(new Array(1), [])).toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(calculateTolls([{ id: "a", day: 0, amountCents: 1, exempt: 0 as unknown as boolean }], 1))
      .toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(allocateRations([{ id: "a", quantity: 1, minimum: 2, priority: 0 }], 1))
      .toEqual({ ok: false, code: "INVALID_INPUT" });
  });

  it("reports duplicates separately and validates invalid values in every module", () => {
    const route = { id: "x", x: 0, y: 0, opensAt: 0, closesAt: 0, serviceMinutes: 0 };
    const fuel = { id: "x", distanceKm: 1, loadKg: 0, terrain: "flat" as const, temperatureC: 0 };
    const gift = { id: "x", weightGrams: 1, volumeCm3: 1, priority: 0 };
    const box = { id: "x", maxWeightGrams: 1, maxVolumeCm3: 1 };
    const voucher = { id: "x", percent: 1, limitCents: 1, startsDay: 0, endsDay: 0, uses: 1 };
    const order = { id: "x", amountCents: 1, day: 0 };
    const toll = { id: "x", day: 0, amountCents: 1, exempt: false };
    const ration = { id: "x", quantity: 1, minimum: 1, priority: 0 };
    expect(planRoute([route, route, { ...route, x: NaN }], 0, 0, 0)).toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(priceFuel([fuel, fuel, { ...fuel, loadKg: 0.1 }], 0)).toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(packGifts([gift, gift], [{ ...box, maxVolumeCm3: -1 }])).toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(applyVouchers([voucher, voucher], [{ ...order, day: 100001 }])).toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(calculateTolls([toll, toll, { ...toll, day: -1 }], 0)).toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(allocateRations([ration, ration, { ...ration, priority: 1001 }], 0)).toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(planRoute([route, route], 0, 0, 0)).toEqual({ ok: false, code: "DUPLICATE_ID" });
    expect(priceFuel([fuel, fuel], 0)).toEqual({ ok: false, code: "DUPLICATE_ID" });
    expect(packGifts([gift], [box, box])).toEqual({ ok: false, code: "DUPLICATE_ID" });
    expect(applyVouchers([voucher], [order, order])).toEqual({ ok: false, code: "DUPLICATE_ID" });
    expect(calculateTolls([toll, toll], 0)).toEqual({ ok: false, code: "DUPLICATE_ID" });
    expect(allocateRations([ration, ration], 0)).toEqual({ ok: false, code: "DUPLICATE_ID" });
    expect(packGifts([gift], [box]).ok).toBe(true);
    expect(applyVouchers([voucher], [order]).ok).toBe(true);
  });

  it("accepts inclusive arithmetic limits and rejects values beyond them", () => {
    const maximumInvoice = { id: "i", quantity: 1000, unitCents: 1000000, discountPercent: 0, taxPercent: 0 };
    expect(makeInvoice([maximumInvoice]).ok).toBe(true);
    expect(makeInvoice([maximumInvoice, { ...maximumInvoice, id: "j", quantity: 1, unitCents: 1 }]))
      .toEqual({ ok: false, code: "LIMIT_EXCEEDED" });
    const tolls = Array.from({ length: 1001 }, (_, day) => ({ id: String(day), day, amountCents: 1000000, exempt: false }));
    expect(calculateTolls(tolls.slice(0, 1000), 1000000).ok).toBe(true);
    expect(calculateTolls(tolls, 1000000)).toEqual({ ok: false, code: "LIMIT_EXCEEDED" });
    const vouchers = [
      { id: "a", percent: 100, limitCents: 1000000, startsDay: 0, endsDay: 0, uses: 1000 },
      { id: "b", percent: 100, limitCents: 1000000, startsDay: 0, endsDay: 0, uses: 1 },
    ];
    const orders = Array.from({ length: 1001 }, (_, i) => ({ id: String(i), amountCents: 1000000, day: 0 }));
    expect(applyVouchers(vouchers, orders.slice(0, 1000)).ok).toBe(true);
    expect(applyVouchers(vouchers, orders)).toEqual({ ok: false, code: "LIMIT_EXCEEDED" });
  });
});
