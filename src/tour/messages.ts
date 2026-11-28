import type { OutboundMessage, MessagePlan, MessagesError, TourResult } from "./types";
const integer = (n: unknown, min: number, max: number) => typeof n === "number" && Number.isSafeInteger(n) && n >= min && n <= max;
const id = (s: unknown) => typeof s === "string" && s.length > 0 && s.trim() === s;
const cmp = (a: string, b: string) => a < b ? -1 : a > b ? 1 : 0;
export function planMessages(messages: OutboundMessage[], budgetCents: number, segmentPriceCents: number): TourResult<MessagePlan, MessagesError> {
  if (!integer(budgetCents, 0, 1000000000) || !integer(segmentPriceCents, 0, 100000) || !Array.isArray(messages) || !Array.from(messages).every(m => m !== null && typeof m === "object" && !Array.isArray(m) && id(m.id) && typeof m.text === "string" && m.text.length > 0 && m.text.length <= 10000 && integer(m.priority, -1000, 1000) && typeof m.urgent === "boolean")) return { ok: false, code: "INVALID_INPUT" };
  if (new Set(messages.map(m => m.id)).size !== messages.length) return { ok: false, code: "DUPLICATE_ID" };
  const prepared = messages.map(m => { const segments = Math.ceil(m.text.length / 160); return { ...m, segments, costCents: segments * segmentPriceCents * (m.urgent ? 2 : 1) }; });
  if (prepared.some(m => m.costCents > 10000000)) return { ok: false, code: "LIMIT_EXCEEDED" };
  const sent: MessagePlan["sent"] = [], deferred: string[] = [];
  let totalCents = 0;
  for (const m of prepared.sort((a, b) => b.priority - a.priority || cmp(a.id, b.id))) {
    if (m.costCents > budgetCents - totalCents) deferred.push(m.id);
    else { totalCents += m.costCents; sent.push({ id: m.id, segments: m.segments, costCents: m.costCents }); }
  }
  return { ok: true, value: { sent, deferred, totalCents } };
}
