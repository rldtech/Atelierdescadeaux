import type { PackingBox, PackingError, PackingGift, PackingPlan, TourResult } from "./types";

const id = (v: unknown): v is string => typeof v === "string" && v.length > 0 && v.trim() === v;
const integer = (v: unknown, min: number, max: number): v is number =>
  typeof v === "number" && Number.isSafeInteger(v) && v >= min && v <= max;
const object = (v: unknown): v is Record<string, unknown> => v !== null && typeof v === "object" && !Array.isArray(v);
const compare = (a: string, b: string): number => a < b ? -1 : a > b ? 1 : 0;

export function packGifts(gifts: PackingGift[], boxes: PackingBox[]): TourResult<PackingPlan, PackingError> {
  try {
    if (!Array.isArray(gifts) || !Array.isArray(boxes)) return { ok: false, code: "INVALID_INPUT" };
    for (const gift of gifts) {
      if (!object(gift) || !id(gift.id) || !integer(gift.weightGrams, 1, 100000) ||
          !integer(gift.volumeCm3, 1, 100000) || !integer(gift.priority, -1000, 1000))
        return { ok: false, code: "INVALID_INPUT" };
    }
    for (const box of boxes) {
      if (!object(box) || !id(box.id) || !integer(box.maxWeightGrams, 0, 100000) ||
          !integer(box.maxVolumeCm3, 0, 100000)) return { ok: false, code: "INVALID_INPUT" };
    }
    if (new Set(gifts.map(g => g.id)).size !== gifts.length || new Set(boxes.map(b => b.id)).size !== boxes.length)
      return { ok: false, code: "DUPLICATE_ID" };
    const usage = boxes.map(box => ({ id: box.id, weightGrams: 0, volumeCm3: 0 }));
    const sortedBoxes = boxes.map((box, index) => ({ box, index })).sort((a, b) => compare(a.box.id, b.box.id));
    const sortedGifts = gifts.slice().sort((a, b) => b.priority - a.priority || compare(a.id, b.id));
    const value: PackingPlan = { packed: [], unpacked: [], boxes: usage };
    for (const gift of sortedGifts) {
      const selected = sortedBoxes.find(({ box, index }) => usage[index]!.weightGrams + gift.weightGrams <= box.maxWeightGrams &&
        usage[index]!.volumeCm3 + gift.volumeCm3 <= box.maxVolumeCm3);
      if (selected) {
        usage[selected.index]!.weightGrams += gift.weightGrams;
        usage[selected.index]!.volumeCm3 += gift.volumeCm3;
        value.packed.push({ giftId: gift.id, boxId: selected.box.id });
      } else value.unpacked.push(gift.id);
    }
    return { ok: true, value };
  } catch {
    return { ok: false, code: "INVALID_INPUT" };
  }
}
