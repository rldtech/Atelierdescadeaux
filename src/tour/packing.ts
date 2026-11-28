import type { PackingGift, PackingBox, PackingPlan, PackingError, TourResult } from "./types";

const integer = (n: unknown, min: number, max: number): n is number =>
  typeof n === "number" && Number.isSafeInteger(n) && n >= min && n <= max;
const id = (s: unknown): s is string => typeof s === "string" && s.length > 0 && s.trim() === s;
const compare = (a: string, b: string): number => a < b ? -1 : a > b ? 1 : 0;

export function packGifts(gifts: PackingGift[], boxes: PackingBox[]): TourResult<PackingPlan, PackingError> {
  if (!Array.isArray(gifts) || !Array.isArray(boxes) || Array.from(gifts).some(g =>
    !g || typeof g !== "object" || Array.isArray(g) || !id(g.id) ||
    !integer(g.weightGrams, 1, 100000) || !integer(g.volumeCm3, 1, 100000) || !integer(g.priority, -1000, 1000)) ||
    Array.from(boxes).some(b => !b || typeof b !== "object" || Array.isArray(b) || !id(b.id) ||
      !integer(b.maxWeightGrams, 0, 100000) || !integer(b.maxVolumeCm3, 0, 100000))) {
    return { ok: false, code: "INVALID_INPUT" };
  }
  if (new Set(gifts.map(g => g.id)).size !== gifts.length || new Set(boxes.map(b => b.id)).size !== boxes.length)
    return { ok: false, code: "DUPLICATE_ID" };
  const usage = boxes.map(b => ({ id: b.id, weightGrams: 0, volumeCm3: 0 }));
  const sortedBoxes = boxes.map((box, index) => ({ box, usage: usage[index]! })).sort((a, b) => compare(a.box.id, b.box.id));
  const packed: PackingPlan["packed"] = [];
  const unpacked: string[] = [];
  for (const gift of [...gifts].sort((a, b) => b.priority - a.priority || compare(a.id, b.id))) {
    const target = sortedBoxes.find(({ box, usage: u }) =>
      u.weightGrams + gift.weightGrams <= box.maxWeightGrams && u.volumeCm3 + gift.volumeCm3 <= box.maxVolumeCm3);
    if (!target) unpacked.push(gift.id);
    else {
      target.usage.weightGrams += gift.weightGrams;
      target.usage.volumeCm3 += gift.volumeCm3;
      packed.push({ giftId: gift.id, boxId: target.box.id });
    }
  }
  return { ok: true, value: { packed, unpacked, boxes: usage } };
}
