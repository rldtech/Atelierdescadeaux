import type { MaintenancePart, MaintenanceReport, MaintenanceError, TourResult } from "./types";

const id = (v: unknown): v is string => typeof v === "string" && v.length > 0 && v.trim() === v;
const int = (v: unknown, min: number, max: number): v is number => Number.isSafeInteger(v) && (v as number) >= min && (v as number) <= max;

export function inspectMaintenance(parts: MaintenancePart[], nextTripKm: number): TourResult<MaintenanceReport, MaintenanceError> {
  if (!int(nextTripKm, 0, 1000000) || !Array.isArray(parts) || !Array.from(parts).every(p => p !== null && typeof p === "object" && id(p.id) && int(p.intervalKm, 1, 1000000) && int(p.sinceServiceKm, 0, 1000000) && typeof p.mandatory === "boolean")) return { ok: false, code: "INVALID_INPUT" };
  if (new Set(parts.map(p => p.id)).size !== parts.length) return { ok: false, code: "DUPLICATE_ID" };
  let departureAllowed = true;
  const result: MaintenanceReport["parts"] = parts.map(p => {
    const remainingKm = Math.max(0, p.intervalKm - p.sinceServiceKm);
    const status = p.sinceServiceKm > p.intervalKm ? "overdue" : nextTripKm > remainingKm ? "due" : "ok";
    if (p.mandatory && status !== "ok") departureAllowed = false;
    return { id: p.id, remainingKm, status };
  });
  return { ok: true, value: { parts: result, departureAllowed } };
}
