import type { Seal, SealReport, SealsError, TourResult } from "./types";

const id = (v: unknown): v is string => typeof v === "string" && v.length > 0 && v.trim() === v;
const integer = (v: unknown, min: number, max: number): v is number =>
  typeof v === "number" && Number.isSafeInteger(v) && v >= min && v <= max;

export function inspectSeals(seals: Seal[], today: number): TourResult<SealReport, SealsError> {
  if (!Array.isArray(seals) || !integer(today, 0, 100000)) return { ok: false, code: "INVALID_INPUT" };
  for (const seal of seals) {
    if (!seal || typeof seal !== "object" || !id(seal.id) || typeof seal.serial !== "string" ||
      seal.serial.length < 1 || seal.serial.length > 20 || /[^0-9A-Z]/.test(seal.serial) ||
      !integer(seal.declaredChecksum, 0, 96) ||
      !integer(seal.issuedDay, 0, 100000) || !integer(seal.expiresDay, 0, 100000) ||
      seal.issuedDay > seal.expiresDay) return { ok: false, code: "INVALID_INPUT" };
  }
  if (new Set(seals.map(seal => seal.id)).size !== seals.length) return { ok: false, code: "DUPLICATE_ID" };
  let validCount = 0;
  const lines: SealReport["seals"] = seals.map(seal => {
    let checksum = 0;
    for (let i = 0; i < seal.serial.length; i++) checksum += seal.serial.charCodeAt(i) * (i + 1);
    checksum %= 97;
    const reason = seal.issuedDay > today ? "future" : seal.expiresDay < today ? "expired" :
      checksum !== seal.declaredChecksum ? "checksum" : "valid";
    const valid = reason === "valid";
    if (valid) validCount++;
    return { id: seal.id, checksum, valid, reason };
  });
  return { ok: true, value: { seals: lines, validCount } };
}
