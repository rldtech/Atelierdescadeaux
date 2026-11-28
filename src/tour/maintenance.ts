import type { MaintenancePart, MaintenanceReport, MaintenanceError, TourResult } from "./types";

const integer = (n: unknown, min: number, max: number): n is number =>
  Number.isSafeInteger(n) && (n as number) >= min && (n as number) <= max;
const id = (s: unknown): s is string => typeof s === "string" && s.length > 0 && s.trim() === s;

export function inspectMaintenance(parts: MaintenancePart[], nextTripKm: number): TourResult<MaintenanceReport, MaintenanceError> {
  if (!Array.isArray(parts) || !integer(nextTripKm, 0, 1_000_000)) return { ok: false, code: "INVALID_INPUT" };
  for (const part of parts) {
    if (!part || typeof part !== "object" || Array.isArray(part) || !id(part.id) ||
      !integer(part.intervalKm, 1, 1_000_000) || !integer(part.sinceServiceKm, 0, 1_000_000) ||
      typeof part.mandatory !== "boolean") return { ok: false, code: "INVALID_INPUT" };
  }
  if (new Set(parts.map(p => p.id)).size !== parts.length) return { ok: false, code: "DUPLICATE_ID" };
  let departureAllowed = true;
  const lines: MaintenanceReport["parts"] = parts.map(part => {
    const remainingKm = Math.max(0, part.intervalKm - part.sinceServiceKm);
    const status = part.sinceServiceKm > part.intervalKm ? "overdue" : nextTripKm > remainingKm ? "due" : "ok";
    if (part.mandatory && status !== "ok") departureAllowed = false;
    return { id: part.id, remainingKm, status };
  });
  return { ok: true, value: { parts: lines, departureAllowed } };
}
