import type { MaintenanceError, MaintenancePart, MaintenanceReport, TourResult } from "./types";

const integer = (n: unknown, min: number, max: number): n is number =>
  typeof n === "number" && Number.isSafeInteger(n) && n >= min && n <= max;
const id = (v: unknown): v is string => typeof v === "string" && v.length > 0 && v.trim() === v;

export function inspectMaintenance(parts: MaintenancePart[], nextTripKm: number): TourResult<MaintenanceReport, MaintenanceError> {
  if (!Array.isArray(parts) || !integer(nextTripKm, 0, 1000000)) return { ok: false, code: "INVALID_INPUT" };
  for (const p of parts) {
    if (!p || typeof p !== "object" || !id(p.id) || !integer(p.intervalKm, 1, 1000000) ||
      !integer(p.sinceServiceKm, 0, 1000000) || typeof p.mandatory !== "boolean") {
      return { ok: false, code: "INVALID_INPUT" };
    }
  }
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
