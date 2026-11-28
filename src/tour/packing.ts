import type { PackingGift, PackingBox, PackingPlan, PackingError, TourResult } from "./types";
const id = (v: unknown): v is string => typeof v === "string" && v.length > 0 && v.trim() === v;
const num = (v: unknown, min: number, max: number): v is number => typeof v === "number" && Number.isSafeInteger(v) && v >= min && v <= max;
const cmp = (a: string, b: string) => a < b ? -1 : a > b ? 1 : 0;
export function packGifts(gifts: PackingGift[], boxes: PackingBox[]): TourResult<PackingPlan, PackingError> {
  if (!Array.isArray(gifts) || !Array.isArray(boxes) || !Array.from(gifts).every(g => g != null && typeof g === "object" && !Array.isArray(g) && id(g.id) && num(g.weightGrams, 1, 100000) && num(g.volumeCm3, 1, 100000) && num(g.priority, -1000, 1000)) || !Array.from(boxes).every(b => b != null && typeof b === "object" && !Array.isArray(b) && id(b.id) && num(b.maxWeightGrams, 0, 100000) && num(b.maxVolumeCm3, 0, 100000))) return { ok: false, code: "INVALID_INPUT" };
  if (new Set(gifts.map(g => g.id)).size !== gifts.length || new Set(boxes.map(b => b.id)).size !== boxes.length) return { ok: false, code: "DUPLICATE_ID" };
  const states = boxes.map(b => ({ box: b, weightGrams: 0, volumeCm3: 0 })), sorted = [...states].sort((a, b) => cmp(a.box.id, b.box.id));
  const packed: PackingPlan["packed"] = [], unpacked: string[] = [];
  for (const g of [...gifts].sort((a, b) => b.priority - a.priority || cmp(a.id, b.id))) {
    const b = sorted.find(b => b.weightGrams + g.weightGrams <= b.box.maxWeightGrams && b.volumeCm3 + g.volumeCm3 <= b.box.maxVolumeCm3);
    if (!b) unpacked.push(g.id);
    else { b.weightGrams += g.weightGrams; b.volumeCm3 += g.volumeCm3; packed.push({ giftId: g.id, boxId: b.box.id }); }
  }
  return { ok: true, value: { packed, unpacked, boxes: states.map(b => ({ id: b.box.id, weightGrams: b.weightGrams, volumeCm3: b.volumeCm3 })) } };
}
