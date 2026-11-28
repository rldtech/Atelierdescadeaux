import type { Seal, SealReport, SealsError, TourResult } from "./types";

const integer = (n: unknown, min: number, max: number): n is number =>
  typeof n === "number" && Number.isSafeInteger(n) && n >= min && n <= max;
const id = (v: unknown): v is string => typeof v === "string" && v.length > 0 && v.trim() === v;

export function inspectSeals(seals: Seal[], today: number): TourResult<SealReport, SealsError> {
  if (!Array.isArray(seals) || !integer(today, 0, 100000)) return { ok: false, code: "INVALID_INPUT" };
  for (const s of seals) {
    if (!s || typeof s !== "object" || !id(s.id) || typeof s.serial !== "string" ||
      s.serial.length < 1 || s.serial.length > 20 || /[^0-9A-Z]/.test(s.serial) || !integer(s.declaredChecksum, 0, 96) ||
      !integer(s.issuedDay, 0, 100000) || !integer(s.expiresDay, 0, 100000) || s.issuedDay > s.expiresDay) {
      return { ok: false, code: "INVALID_INPUT" };
    }
  }
  if (new Set(seals.map(s => s.id)).size !== seals.length) return { ok: false, code: "DUPLICATE_ID" };
  let validCount = 0;
  const lines: SealReport["seals"] = seals.map(s => {
    let checksum = 0;
    for (let i = 0; i < s.serial.length; i++) checksum = (checksum + s.serial.charCodeAt(i) * (i + 1)) % 97;
    const reason = s.issuedDay > today ? "future" : s.expiresDay < today ? "expired" :
      checksum !== s.declaredChecksum ? "checksum" : "valid";
    const valid = reason === "valid";
    if (valid) validCount++;
    return { id: s.id, checksum, valid, reason };
  });
  return { ok: true, value: { seals: lines, validCount } };
}
