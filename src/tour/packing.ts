import type { PackingGift, PackingBox, PackingPlan, PackingError, TourResult } from "./types";
const integer = (n: unknown, min: number, max: number) => typeof n === "number" && Number.isSafeInteger(n) && n >= min && n <= max;
const id = (s: unknown) => typeof s === "string" && s.length > 0 && s.trim() === s;
const cmp = (a: string, b: string) => a < b ? -1 : a > b ? 1 : 0;
export function packGifts(gifts: PackingGift[], boxes: PackingBox[]): TourResult<PackingPlan, PackingError> {
  if (!Array.isArray(gifts) || !Array.isArray(boxes) || !Array.from(gifts).every(g => g !== null && typeof g === "object" && !Array.isArray(g) && id(g.id) && integer(g.weightGrams, 1, 100000) && integer(g.volumeCm3, 1, 100000) && integer(g.priority, -1000, 1000)) || !Array.from(boxes).every(b => b !== null && typeof b === "object" && !Array.isArray(b) && id(b.id) && integer(b.maxWeightGrams, 0, 100000) && integer(b.maxVolumeCm3, 0, 100000))) return { ok: false, code: "INVALID_INPUT" };
  if (new Set(gifts.map(g => g.id)).size !== gifts.length || new Set(boxes.map(b => b.id)).size !== boxes.length) return { ok: false, code: "DUPLICATE_ID" };
  const usage = boxes.map(b => ({ id: b.id, weightGrams: 0, volumeCm3: 0, maxWeightGrams: b.maxWeightGrams, maxVolumeCm3: b.maxVolumeCm3 }));
  const sortedBoxes = [...usage].sort((a, b) => cmp(a.id, b.id));
  const packed: PackingPlan["packed"] = [], unpacked: string[] = [];
  for (const gift of [...gifts].sort((a, b) => b.priority - a.priority || cmp(a.id, b.id))) {
    const box = sortedBoxes.find(b => b.weightGrams + gift.weightGrams <= b.maxWeightGrams && b.volumeCm3 + gift.volumeCm3 <= b.maxVolumeCm3);
    if (!box) unpacked.push(gift.id);
    else { box.weightGrams += gift.weightGrams; box.volumeCm3 += gift.volumeCm3; packed.push({ giftId: gift.id, boxId: box.id }); }
  }
  return { ok: true, value: { packed, unpacked, boxes: usage.map(({ id, weightGrams, volumeCm3 }) => ({ id, weightGrams, volumeCm3 })) } };
}
