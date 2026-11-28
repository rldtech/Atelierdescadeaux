import type { MaintenancePart, MaintenanceReport, MaintenanceError, TourResult } from "./types";

const integer = (n: unknown, min: number, max: number): n is number =>
  typeof n === "number" && Number.isSafeInteger(n) && n >= min && n <= max;
const id = (s: unknown): s is string => typeof s === "string" && s.length > 0 && s.trim() === s;

export function inspectMaintenance(parts: MaintenancePart[], nextTripKm: number): TourResult<MaintenanceReport, MaintenanceError> {
  if (!integer(nextTripKm, 0, 1_000_000) || !Array.isArray(parts) ||
    !Array.from(parts).every(p => p !== null && typeof p === "object" && !Array.isArray(p) && id(p.id) &&
      integer(p.intervalKm, 1, 1_000_000) && integer(p.sinceServiceKm, 0, 1_000_000) && typeof p.mandatory === "boolean"))
    return { ok: false, code: "INVALID_INPUT" };
  if (new Set(parts.map(p => p.id)).size !== parts.length) return { ok: false, code: "DUPLICATE_ID" };
  let departureAllowed = true;
  const lines: MaintenanceReport["parts"] = parts.map(p => {
    const remainingKm = Math.max(0, p.intervalKm - p.sinceServiceKm);
    const status = p.sinceServiceKm > p.intervalKm ? "overdue" : nextTripKm > remainingKm ? "due" : "ok";
    if (p.mandatory && status !== "ok") departureAllowed = false;
    return { id: p.id, remainingKm, status };
  });
  return { ok: true, value: { parts: lines, departureAllowed } };
}
