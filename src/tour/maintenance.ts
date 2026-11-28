import type { MaintenanceError, MaintenancePart, MaintenanceReport, TourResult } from "./types";

const isId = (value: unknown): value is string =>
  typeof value === "string" && value.length > 0 && value.trim() === value;
const inRange = (value: unknown, min: number, max: number): value is number =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= min && value <= max;
const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

export function inspectMaintenance(
  parts: MaintenancePart[], nextTripKm: number,
): TourResult<MaintenanceReport, MaintenanceError> {
  if (!Array.isArray(parts) || !inRange(nextTripKm, 0, 1000000)) return { ok: false, code: "INVALID_INPUT" };
  for (const part of parts) {
    if (!isRecord(part) || !isId(part.id) || !inRange(part.intervalKm, 1, 1000000) ||
        !inRange(part.sinceServiceKm, 0, 1000000) || typeof part.mandatory !== "boolean") {
      return { ok: false, code: "INVALID_INPUT" };
    }
  }
  if (new Set(parts.map(p => p.id)).size !== parts.length) return { ok: false, code: "DUPLICATE_ID" };
  let departureAllowed = true;
  const lines: MaintenanceReport["parts"] = parts.map(part => {
    const remainingKm = Math.max(0, part.intervalKm - part.sinceServiceKm);
    const status = part.sinceServiceKm > part.intervalKm ? "overdue" :
      nextTripKm > remainingKm ? "due" : "ok";
    if (part.mandatory && status !== "ok") departureAllowed = false;
    return { id: part.id, remainingKm, status };
  });
  return { ok: true, value: { parts: lines, departureAllowed } };
}
