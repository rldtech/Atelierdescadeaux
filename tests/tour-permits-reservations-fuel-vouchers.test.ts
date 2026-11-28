import { describe, expect, it } from "vitest";
import { assignPermits } from "../src/tour/permits";
import { reserveRest } from "../src/tour/reservations";
import { priceFuel } from "../src/tour/fuel";
import { applyVouchers } from "../src/tour/vouchers";
import type { BorderCrossing, BorderPermit, FuelLeg, RestRequest, RestStation, Voucher, VoucherOrder } from "../src/tour/types";

describe("assignPermits", () => {
  it("uses earliest expiration then lexicographic id, including date boundaries, without mutation", () => {
    const permits: BorderPermit[] = [
      { id: "z", zone: "N", beginsDay: 0, endsDay: 10, entries: 1 },
      { id: "b", zone: "N", beginsDay: 5, endsDay: 5, entries: 1 },
      { id: "a", zone: "N", beginsDay: 5, endsDay: 5, entries: 1 },
      { id: "empty", zone: "N", beginsDay: 0, endsDay: 10, entries: 0 },
    ];
    const crossings: BorderCrossing[] = ["a", "2", "3", "4"].map((id) => ({ id, zone: "N", day: 5 }));
    permits.forEach(Object.freeze);
    crossings.forEach(Object.freeze);
    Object.freeze(permits);
    Object.freeze(crossings);
    expect(assignPermits(permits, crossings)).toEqual({ ok: true, value: {
      crossings: [{ crossingId: "a", permitId: "a" }, { crossingId: "2", permitId: "b" }, { crossingId: "3", permitId: "z" }],
      rejected: ["4"], remaining: permits.map((p) => ({ permitId: p.id, entries: 0 })),
    } });
  });

  it("validates all inputs before duplicate detection", () => {
    const permit: BorderPermit = { id: "x", zone: "N", beginsDay: 0, endsDay: 1, entries: 1 };
    expect(assignPermits([permit, permit], [{ id: "x", zone: " N", day: 0 }])).toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(assignPermits([permit, permit], [])).toEqual({ ok: false, code: "DUPLICATE_ID" });
    expect(assignPermits([permit], [{ id: "x", zone: "N", day: 1 }]).ok).toBe(true);
    expect(assignPermits([permit], [{ id: "c", zone: "N", day: 0 }, { id: "c", zone: "N", day: 1 }])).toEqual({ ok: false, code: "DUPLICATE_ID" });
    expect(assignPermits([], [{ id: "c", zone: "N", day: 0 }])).toEqual({ ok: true, value: { crossings: [], rejected: ["c"], remaining: [] } });
    expect(assignPermits(new Array(1), [])).toEqual({ ok: false, code: "INVALID_INPUT" });
  });
});

describe("reserveRest", () => {
  it("checks peak concurrent occupancy, adjacency, priority, and station id", () => {
    const stations: RestStation[] = [
      { id: "z", opensAt: 0, closesAt: 20, capacity: 1 },
      { id: "a", opensAt: 0, closesAt: 20, capacity: 3 },
    ];
    const requests: RestRequest[] = [
      { id: "wide", start: 0, end: 10, partySize: 1, priority: 1 },
      { id: "second", start: 5, end: 10, partySize: 2, priority: 2 },
      { id: "first", start: 0, end: 5, partySize: 2, priority: 2 },
      { id: "blocked", start: 4, end: 6, partySize: 1, priority: 0 },
      { id: "adjacent", start: 10, end: 20, partySize: 3, priority: -1 },
    ];
    stations.forEach(Object.freeze);
    requests.forEach(Object.freeze);
    Object.freeze(stations);
    Object.freeze(requests);
    expect(reserveRest(stations, requests)).toEqual({ ok: true, value: {
      reservations: [
        { requestId: "first", stationId: "a" }, { requestId: "second", stationId: "a" },
        { requestId: "wide", stationId: "a" }, { requestId: "blocked", stationId: "z" },
        { requestId: "adjacent", stationId: "a" },
      ], rejected: [],
    } });
    expect(reserveRest([{ id: "a", capacity: 1, opensAt: 0, closesAt: 10 }], [
      { id: "a", start: 0, end: 10, partySize: 1, priority: 0 },
      { id: "b", start: 5, end: 6, partySize: 1, priority: 0 },
    ])).toEqual({ ok: true, value: { reservations: [{ requestId: "a", stationId: "a" }], rejected: ["b"] } });
  });

  it("prioritizes invalid requests over duplicated stations and rejects invalid intervals", () => {
    const station: RestStation = { id: "x", capacity: 1, opensAt: 0, closesAt: 10 };
    const bad: RestRequest = { id: "x", start: 2, end: 2, partySize: 1, priority: 0 };
    expect(reserveRest([station, station], [bad])).toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(reserveRest([station, station], [])).toEqual({ ok: false, code: "DUPLICATE_ID" });
    expect(reserveRest([], [null as unknown as RestRequest])).toEqual({ ok: false, code: "INVALID_INPUT" });
  });
});

describe("priceFuel", () => {
  it("rounds each leg separately, applies terrain and freezing factors, and leaves inputs untouched", () => {
    const legs: FuelLeg[] = [
      { id: "one", distanceKm: 1, loadKg: 0, terrain: "flat", temperatureC: 0 },
      { id: "two", distanceKm: 1, loadKg: 1, terrain: "mountains", temperatureC: -1 },
    ];
    legs.forEach(Object.freeze);
    Object.freeze(legs);
    expect(priceFuel(legs, 7)).toEqual({ ok: true, value: {
      legs: [{ id: "one", units: 1, costCents: 7 }, { id: "two", units: 1, costCents: 7 }],
      totalUnits: 2, totalCostCents: 14,
    } });
  });

  it("validates before duplicate and limit errors and includes the numeric limit", () => {
    const leg: FuelLeg = { id: "x", distanceKm: 10_000, loadKg: 0, terrain: "flat", temperatureC: 0 };
    expect(priceFuel([leg, leg, { ...leg, id: "bad", temperatureC: NaN }], 100_000)).toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(priceFuel([leg, leg], 100_000)).toEqual({ ok: false, code: "DUPLICATE_ID" });
    const ten = Array.from({ length: 10 }, (_, i) => ({ ...leg, id: String(i) }));
    expect(priceFuel(ten, 100_000).ok).toBe(true);
    expect(priceFuel([...ten, { ...leg, id: "extra" }], 100_000)).toEqual({ ok: false, code: "LIMIT_EXCEEDED" });
    expect(priceFuel([], 1.5)).toEqual({ ok: false, code: "INVALID_INPUT" });
  });

  it("enforces the units limit independently of price", () => {
    const legs: FuelLeg[] = Array.from({ length: 1650 }, (_, i) => ({
      id: String(i), distanceKm: 10_000, loadKg: 10_000, terrain: "mountains", temperatureC: -1,
    }));
    const boundary: FuelLeg = { id: "boundary", distanceKm: 10_000, loadKg: 9900, terrain: "flat", temperatureC: 0 };
    expect(priceFuel([...legs, boundary], 0).ok).toBe(true);
    expect(priceFuel([...legs, boundary, { ...boundary, id: "extra" }], 0)).toEqual({ ok: false, code: "LIMIT_EXCEEDED" });
  });
});

describe("applyVouchers", () => {
  it("chooses positive maximal discounts with id tie-break, caps, inclusive dates and exhaustion", () => {
    const vouchers: Voucher[] = [
      { id: "z", percent: 50, limitCents: 20, startsDay: 1, endsDay: 2, uses: 1 },
      { id: "a", percent: 30, limitCents: 20, startsDay: 1, endsDay: 2, uses: 1 },
      { id: "zero", percent: 100, limitCents: 0, startsDay: 0, endsDay: 2, uses: 1 },
    ];
    const orders: VoucherOrder[] = [
      { id: "a", amountCents: 100, day: 1 }, { id: "b", amountCents: 100, day: 2 },
      { id: "c", amountCents: 100, day: 2 }, { id: "d", amountCents: 1, day: 3 },
    ];
    vouchers.forEach(Object.freeze);
    orders.forEach(Object.freeze);
    Object.freeze(vouchers);
    Object.freeze(orders);
    expect(applyVouchers(vouchers, orders)).toEqual({ ok: true, value: {
      orders: [{ id: "a", voucherId: "a", discountCents: 20 }, { id: "b", voucherId: "z", discountCents: 20 },
        { id: "c", voucherId: null, discountCents: 0 }, { id: "d", voucherId: null, discountCents: 0 }],
      totalDiscountCents: 40, remaining: [{ id: "z", uses: 0 }, { id: "a", uses: 0 }, { id: "zero", uses: 1 }],
    } });
    expect(applyVouchers([{ id: "v", percent: 50, limitCents: 100, startsDay: 0, endsDay: 0, uses: 1 }],
      [{ id: "o", day: 0, amountCents: 1 }])).toEqual({ ok: true, value: {
        orders: [{ id: "o", voucherId: null, discountCents: 0 }], totalDiscountCents: 0, remaining: [{ id: "v", uses: 1 }],
      } });
  });

  it("checks validation and duplicate priority, and the inclusive total limit", () => {
    const voucher: Voucher = { id: "v", percent: 100, limitCents: 1_000_000, startsDay: 0, endsDay: 0, uses: 1000 };
    const orders = Array.from({ length: 1001 }, (_, i) => ({ id: String(i), day: 0, amountCents: 1_000_000 }));
    expect(applyVouchers([voucher, voucher], [...orders, { id: "invalid", day: -1, amountCents: 0 }])).toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(applyVouchers([voucher, voucher], orders)).toEqual({ ok: false, code: "DUPLICATE_ID" });
    expect(applyVouchers([voucher], orders.slice(0, 1000)).ok).toBe(true);
    expect(applyVouchers([voucher, { ...voucher, id: "w", uses: 1 }], orders)).toEqual({ ok: false, code: "LIMIT_EXCEEDED" });
    expect(applyVouchers([], new Array(1))).toEqual({ ok: false, code: "INVALID_INPUT" });
  });
});
