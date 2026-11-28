import type { PackingGift, PackingBox, PackingPlan, PackingError, TourResult } from "./types";

const id = (v: unknown): v is string => typeof v === "string" && v.length > 0 && v.trim() === v;
const int = (v: unknown, min: number, max: number): v is number => Number.isSafeInteger(v) && (v as number) >= min && (v as number) <= max;
const cmp = (a: string, b: string) => a < b ? -1 : a > b ? 1 : 0;

export function packGifts(gifts: PackingGift[], boxes: PackingBox[]): TourResult<PackingPlan, PackingError> {
  if (!Array.isArray(gifts) || !Array.isArray(boxes) || !Array.from(gifts).every(g => g !== null && typeof g === "object" && id(g.id) && int(g.weightGrams, 1, 100000) && int(g.volumeCm3, 1, 100000) && int(g.priority, -1000, 1000)) || !Array.from(boxes).every(b => b !== null && typeof b === "object" && id(b.id) && int(b.maxWeightGrams, 0, 100000) && int(b.maxVolumeCm3, 0, 100000))) return { ok: false, code: "INVALID_INPUT" };
  if (new Set(gifts.map(g => g.id)).size !== gifts.length || new Set(boxes.map(b => b.id)).size !== boxes.length) return { ok: false, code: "DUPLICATE_ID" };
  const state = boxes.map(b => ({ ...b, weightGrams: 0, volumeCm3: 0 })), sorted = [...state].sort((a, b) => cmp(a.id, b.id));
  const packed: PackingPlan["packed"] = [], unpacked: string[] = [];
  for (const gift of [...gifts].sort((a, b) => b.priority - a.priority || cmp(a.id, b.id))) {
    const box = sorted.find(b => b.weightGrams + gift.weightGrams <= b.maxWeightGrams && b.volumeCm3 + gift.volumeCm3 <= b.maxVolumeCm3);
    if (!box) unpacked.push(gift.id);
    else { box.weightGrams += gift.weightGrams; box.volumeCm3 += gift.volumeCm3; packed.push({ giftId: gift.id, boxId: box.id }); }
  }
  return { ok: true, value: { packed, unpacked, boxes: state.map(b => ({ id: b.id, weightGrams: b.weightGrams, volumeCm3: b.volumeCm3 })) } };
}
