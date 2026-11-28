import type { OutboundMessage, MessagePlan, MessagesError, TourResult } from "./types";
const id = (v: unknown): v is string => typeof v === "string" && v.length > 0 && v.trim() === v;
const num = (v: unknown, min: number, max: number): v is number => typeof v === "number" && Number.isSafeInteger(v) && v >= min && v <= max;
const cmp = (a: string, b: string) => a < b ? -1 : a > b ? 1 : 0;
export function planMessages(messages: OutboundMessage[], budgetCents: number, segmentPriceCents: number): TourResult<MessagePlan, MessagesError> {
  if (!Array.isArray(messages) || !num(budgetCents, 0, 1000000000) || !num(segmentPriceCents, 0, 100000) || !Array.from(messages).every(m => m != null && typeof m === "object" && !Array.isArray(m) && id(m.id) && typeof m.text === "string" && m.text.length > 0 && m.text.length <= 10000 && num(m.priority, -1000, 1000) && typeof m.urgent === "boolean")) return { ok: false, code: "INVALID_INPUT" };
  if (new Set(messages.map(m => m.id)).size !== messages.length) return { ok: false, code: "DUPLICATE_ID" };
  const entries = messages.map(m => { const segments = Math.ceil(m.text.length / 160); return { m, segments, costCents: segments * segmentPriceCents * (m.urgent ? 2 : 1) }; });
  if (entries.some(e => e.costCents > 10000000)) return { ok: false, code: "LIMIT_EXCEEDED" };
  const sent: MessagePlan["sent"] = [], deferred: string[] = [];
  let totalCents = 0;
  for (const e of entries.sort((a, b) => b.m.priority - a.m.priority || cmp(a.m.id, b.m.id))) {
    if (totalCents + e.costCents > budgetCents) deferred.push(e.m.id);
    else { sent.push({ id: e.m.id, segments: e.segments, costCents: e.costCents }); totalCents += e.costCents; }
  }
  return { ok: true, value: { sent, deferred, totalCents } };
}
