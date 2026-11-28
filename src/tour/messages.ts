import type { OutboundMessage, MessagePlan, MessagesError, TourResult } from "./types";

const id = (v: unknown): v is string => typeof v === "string" && v.length > 0 && v.trim() === v;
const int = (v: unknown, min: number, max: number): v is number => Number.isSafeInteger(v) && (v as number) >= min && (v as number) <= max;
const cmp = (a: string, b: string) => a < b ? -1 : a > b ? 1 : 0;

export function planMessages(messages: OutboundMessage[], budgetCents: number, segmentPriceCents: number): TourResult<MessagePlan, MessagesError> {
  if (!int(budgetCents, 0, 1000000000) || !int(segmentPriceCents, 0, 100000) || !Array.isArray(messages) || !Array.from(messages).every(m => m !== null && typeof m === "object" && id(m.id) && typeof m.text === "string" && m.text.length > 0 && m.text.length <= 10000 && int(m.priority, -1000, 1000) && typeof m.urgent === "boolean")) return { ok: false, code: "INVALID_INPUT" };
  if (new Set(messages.map(m => m.id)).size !== messages.length) return { ok: false, code: "DUPLICATE_ID" };
  const candidates = messages.map(m => ({ ...m, segments: Math.ceil(m.text.length / 160), costCents: Math.ceil(m.text.length / 160) * segmentPriceCents * (m.urgent ? 2 : 1) }));
  if (candidates.some(m => m.costCents > 10000000)) return { ok: false, code: "LIMIT_EXCEEDED" };
  const sent: MessagePlan["sent"] = [], deferred: string[] = [];
  let totalCents = 0;
  for (const m of candidates.sort((a, b) => b.priority - a.priority || cmp(a.id, b.id))) {
    if (m.costCents > budgetCents - totalCents) deferred.push(m.id);
    else { sent.push({ id: m.id, segments: m.segments, costCents: m.costCents }); totalCents += m.costCents; }
  }
  return { ok: true, value: { sent, deferred, totalCents } };
}
