import { describe, expect, it } from "vitest";
import { assignPermits } from "../src/tour/permits";
import { makeInvoice } from "../src/tour/invoice";
import { monitorCooling } from "../src/tour/cooling";
import { applyVouchers } from "../src/tour/vouchers";
import { inspectMaintenance } from "../src/tour/maintenance";
import { planMessages } from "../src/tour/messages";
import { inspectSeals } from "../src/tour/seals";
import { calculateTolls } from "../src/tour/tolls";

describe("permits", () => {
  it("uses earliest expiry then id, preserves inputs and allows cross-array ids", () => {
    const permits = [
      { id: "z", zone: "A", beginsDay: 0, endsDay: 3, entries: 1 },
      { id: "a", zone: "A", beginsDay: 1, endsDay: 3, entries: 1 },
      { id: "b", zone: "A", beginsDay: 0, endsDay: 4, entries: 0 },
    ];
    const crossings = ["a", "x", "y"].map(id => ({ id, zone: "A", day: 3 }));
    const before = structuredClone({ permits, crossings });
    expect(assignPermits(permits, crossings)).toEqual({ ok: true, value: {
      crossings: [{ crossingId: "a", permitId: "a" }, { crossingId: "x", permitId: "z" }],
      rejected: ["y"], remaining: [{ permitId: "z", entries: 0 }, { permitId: "a", entries: 0 }, { permitId: "b", entries: 0 }],
    } });
    expect({ permits, crossings }).toEqual(before);
  });
  it("prioritizes invalid values in either array over duplicate identifiers", () => {
    const p = { id: "a", zone: "z", beginsDay: 0, endsDay: 1, entries: 1 };
    expect(assignPermits([p, p], [{ id: "x", zone: " z", day: 0 }])).toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(assignPermits([p, p], [])).toEqual({ ok: false, code: "DUPLICATE_ID" });
  });
});

describe("invoice", () => {
  it("rounds discounts and taxes half up per line", () => {
    expect(makeInvoice([
      { id: "a", quantity: 1, unitCents: 5, discountPercent: 10, taxPercent: 50 },
      { id: "b", quantity: 1, unitCents: 1, discountPercent: 0, taxPercent: 50 },
    ])).toEqual({ ok: true, value: {
      lines: [{ id: "a", netCents: 4, taxCents: 2, totalCents: 6 }, { id: "b", netCents: 1, taxCents: 1, totalCents: 2 }],
      netCents: 5, taxCents: 3, totalCents: 8,
    } });
  });
  it("honors error priority and inclusive invoice limit", () => {
    const item = { id: "a", quantity: 1000, unitCents: 1000000, discountPercent: 0, taxPercent: 0 };
    expect(makeInvoice([item]).ok).toBe(true);
    expect(makeInvoice([item, { ...item, id: "b", quantity: 1, unitCents: 1 }])).toEqual({ ok: false, code: "LIMIT_EXCEEDED" });
    expect(makeInvoice([item, item, { ...item, id: "c", taxPercent: 101 }])).toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(makeInvoice([item, item])).toEqual({ ok: false, code: "DUPLICATE_ID" });
  });
});

describe("cooling", () => {
  it("sorts ties by id, resets consecutive counts and includes boundaries", () => {
    const samples = [
      { id: "d", minute: 2, temperatureC: 5 }, { id: "b", minute: 1, temperatureC: 6 },
      { id: "a", minute: 1, temperatureC: -1 }, { id: "e", minute: 3, temperatureC: 6 },
    ];
    const before = structuredClone(samples);
    expect(monitorCooling(samples, 0, 5, 2)).toEqual({ ok: true, value: { samples: [
      { id: "a", outside: true, consecutive: 1, alert: false }, { id: "b", outside: true, consecutive: 2, alert: true },
      { id: "d", outside: false, consecutive: 0, alert: false }, { id: "e", outside: true, consecutive: 1, alert: false },
    ], firstAlertId: "b" } });
    expect(samples).toEqual(before);
    expect(monitorCooling([samples[0]!, samples[0]!], 6, 5, 1)).toEqual({ ok: false, code: "INVALID_INPUT" });
  });
});

describe("vouchers", () => {
  it("selects the highest positive discount with id ties and consumes only selected uses", () => {
    const vouchers = [
      { id: "z", percent: 50, limitCents: 10, startsDay: 1, endsDay: 2, uses: 1 },
      { id: "a", percent: 50, limitCents: 10, startsDay: 1, endsDay: 2, uses: 1 },
    ];
    const orders = [{ id: "a", amountCents: 21, day: 1 }, { id: "b", amountCents: 21, day: 2 },
      { id: "c", amountCents: 1, day: 2 }];
    const before = structuredClone({ vouchers, orders });
    expect(applyVouchers(vouchers, orders)).toEqual({ ok: true, value: {
      orders: [{ id: "a", voucherId: "a", discountCents: 10 }, { id: "b", voucherId: "z", discountCents: 10 },
        { id: "c", voucherId: null, discountCents: 0 }],
      totalDiscountCents: 20, remaining: [{ id: "z", uses: 0 }, { id: "a", uses: 0 }],
    } });
    expect({ vouchers, orders }).toEqual(before);
  });
  it("enforces total and error priority", () => {
    const vouchers = Array.from({ length: 2 }, (_, i) =>
      ({ id: String(i), percent: 100, limitCents: 1000000, startsDay: 0, endsDay: 1, uses: 1000 }));
    const orders = Array.from({ length: 1001 }, (_, i) => ({ id: String(i), amountCents: 1000000, day: 0 }));
    expect(applyVouchers(vouchers, orders.slice(0, 1000)).ok).toBe(true);
    expect(applyVouchers(vouchers, orders)).toEqual({ ok: false, code: "LIMIT_EXCEEDED" });
    expect(applyVouchers([vouchers[0]!, vouchers[0]!], [{ ...orders[0]!, day: -1 }])).toEqual({ ok: false, code: "INVALID_INPUT" });
  });
});

describe("maintenance", () => {
  it("distinguishes strictly overdue, due and optional faults", () => {
    const parts = [
      { id: "a", intervalKm: 100, sinceServiceKm: 90, mandatory: true },
      { id: "b", intervalKm: 100, sinceServiceKm: 101, mandatory: false },
    ];
    expect(inspectMaintenance(parts, 10)).toEqual({ ok: true, value: {
      parts: [{ id: "a", remainingKm: 10, status: "ok" }, { id: "b", remainingKm: 0, status: "overdue" }],
      departureAllowed: true,
    } });
    expect(inspectMaintenance(parts, 11)).toMatchObject({ ok: true, value: { departureAllowed: false } });
    expect(inspectMaintenance([parts[0]!, parts[0]!], -1)).toEqual({ ok: false, code: "INVALID_INPUT" });
  });
});

describe("messages", () => {
  it("counts UTF-16 segments, sorts, skips expensive messages and continues", () => {
    const messages = [
      { id: "z", text: "😀".repeat(81), priority: 2, urgent: true },
      { id: "a", text: " ", priority: 1, urgent: false },
      { id: "b", text: "x", priority: 1, urgent: false },
    ];
    const before = structuredClone(messages);
    expect(planMessages(messages, 10, 10)).toEqual({ ok: true, value: {
      sent: [{ id: "a", segments: 1, costCents: 10 }], deferred: ["z", "b"], totalCents: 10,
    } });
    expect(messages).toEqual(before);
  });
  it("checks all individual costs before selection, after input and duplicate errors", () => {
    const m = { id: "a", text: "x".repeat(10000), priority: 0, urgent: true };
    expect(planMessages([m], 0, 100000)).toEqual({ ok: false, code: "LIMIT_EXCEEDED" });
    expect(planMessages([m, m], 0, 100000)).toEqual({ ok: false, code: "DUPLICATE_ID" });
    expect(planMessages([m, m, { ...m, id: "b", urgent: 1 } as never], 0, 100000)).toEqual({ ok: false, code: "INVALID_INPUT" });
  });
});

describe("seals", () => {
  it("checks checksum even when dates fail and applies date precedence", () => {
    expect(inspectSeals([
      { id: "a", serial: "A", declaredChecksum: 0, issuedDay: 2, expiresDay: 3 },
      { id: "b", serial: "A", declaredChecksum: 0, issuedDay: 0, expiresDay: 0 },
      { id: "c", serial: "A", declaredChecksum: 65, issuedDay: 1, expiresDay: 1 },
    ], 1)).toEqual({ ok: true, value: { seals: [
      { id: "a", checksum: 65, valid: false, reason: "future" },
      { id: "b", checksum: 65, valid: false, reason: "expired" },
      { id: "c", checksum: 65, valid: true, reason: "valid" },
    ], validCount: 1 } });
  });
  it("rejects trailing newline and gives invalid precedence", () => {
    const s = { id: "a", serial: "A", declaredChecksum: 65, issuedDay: 0, expiresDay: 1 };
    expect(inspectSeals([s, s, { ...s, id: "b", serial: "A\n" }], 0)).toEqual({ ok: false, code: "INVALID_INPUT" });
    expect(inspectSeals([s, s], 0)).toEqual({ ok: false, code: "DUPLICATE_ID" });
  });
});

describe("tolls", () => {
  it("caps independently by day, without exemptions consuming cap", () => {
    expect(calculateTolls([
      { id: "a", day: 1, amountCents: 9, exempt: true }, { id: "b", day: 1, amountCents: 7, exempt: false },
      { id: "c", day: 2, amountCents: 7, exempt: false }, { id: "d", day: 1, amountCents: 7, exempt: false },
    ], 10)).toEqual({ ok: true, value: { passages: [
      { id: "a", chargedCents: 0 }, { id: "b", chargedCents: 7 },
      { id: "c", chargedCents: 7 }, { id: "d", chargedCents: 3 },
    ], totalCents: 17 } });
  });
  it("enforces inclusive total limit and error precedence", () => {
    const passages = Array.from({ length: 1001 }, (_, i) => ({ id: String(i), day: i, amountCents: 1000000, exempt: false }));
    expect(calculateTolls(passages.slice(0, 1000), 1000000).ok).toBe(true);
    expect(calculateTolls(passages, 1000000)).toEqual({ ok: false, code: "LIMIT_EXCEEDED" });
    expect(calculateTolls([passages[0]!, passages[0]!, { ...passages[1]!, exempt: null } as never], 1000000))
      .toEqual({ ok: false, code: "INVALID_INPUT" });
  });
});
