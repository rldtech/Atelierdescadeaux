import type { PackingBox, PackingError, PackingGift, PackingPlan, TourResult } from "./types";

const integer = (value: unknown, min: number, max: number): value is number =>
  Number.isSafeInteger(value) && (value as number) >= min && (value as number) <= max;
const id = (value: unknown): value is string =>
  typeof value === "string" && value.length > 0 && value.trim() === value;
const compare = (a: string, b: string): number => a < b ? -1 : a > b ? 1 : 0;

export function packGifts(gifts: PackingGift[], boxes: PackingBox[]): TourResult<PackingPlan, PackingError> {
  if (!Array.isArray(gifts) || !Array.isArray(boxes)) return { ok: false, code: "INVALID_INPUT" };
  const gs = Array.from(gifts), bs = Array.from(boxes);
  if (!gs.every(g => g !== null && typeof g === "object" && !Array.isArray(g) && id(g.id) &&
    integer(g.weightGrams, 1, 100_000) && integer(g.volumeCm3, 1, 100_000) && integer(g.priority, -1000, 1000)) ||
    !bs.every(b => b !== null && typeof b === "object" && !Array.isArray(b) && id(b.id) &&
      integer(b.maxWeightGrams, 0, 100_000) && integer(b.maxVolumeCm3, 0, 100_000))) {
    return { ok: false, code: "INVALID_INPUT" };
  }
  if (new Set(gs.map(g => g.id)).size !== gs.length || new Set(bs.map(b => b.id)).size !== bs.length) {
    return { ok: false, code: "DUPLICATE_ID" };
  }
  const usage = bs.map(box => ({ box, weightGrams: 0, volumeCm3: 0 }));
  const sorted = usage.slice().sort((a, b) => compare(a.box.id, b.box.id));
  const packed: PackingPlan["packed"] = [], unpacked: string[] = [];
  for (const gift of gs.slice().sort((a, b) => b.priority - a.priority || compare(a.id, b.id))) {
    const box = sorted.find(b => b.weightGrams + gift.weightGrams <= b.box.maxWeightGrams &&
      b.volumeCm3 + gift.volumeCm3 <= b.box.maxVolumeCm3);
    if (!box) unpacked.push(gift.id);
    else {
      box.weightGrams += gift.weightGrams;
      box.volumeCm3 += gift.volumeCm3;
      packed.push({ giftId: gift.id, boxId: box.box.id });
    }
  }
  return { ok: true, value: { packed, unpacked, boxes: usage.map(b => ({ id: b.box.id, weightGrams: b.weightGrams, volumeCm3: b.volumeCm3 })) } };
}
