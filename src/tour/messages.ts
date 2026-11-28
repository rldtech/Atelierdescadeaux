import type { MessagePlan, MessagesError, OutboundMessage, TourResult } from "./types";

const integer = (n: unknown, min: number, max: number): n is number =>
  typeof n === "number" && Number.isSafeInteger(n) && n >= min && n <= max;
const id = (v: unknown): v is string => typeof v === "string" && v.length > 0 && v.trim() === v;
const compare = (a: string, b: string): number => a < b ? -1 : a > b ? 1 : 0;

export function planMessages(messages: OutboundMessage[], budgetCents: number, segmentPriceCents: number): TourResult<MessagePlan, MessagesError> {
  if (!Array.isArray(messages) || !integer(budgetCents, 0, 1000000000) || !integer(segmentPriceCents, 0, 100000)) {
    return { ok: false, code: "INVALID_INPUT" };
  }
  for (const m of messages) {
    if (!m || typeof m !== "object" || !id(m.id) || typeof m.text !== "string" ||
      m.text.length < 1 || m.text.length > 10000 || !integer(m.priority, -1000, 1000) ||
      typeof m.urgent !== "boolean") return { ok: false, code: "INVALID_INPUT" };
  }
  if (new Set(messages.map(m => m.id)).size !== messages.length) return { ok: false, code: "DUPLICATE_ID" };
  const candidates = messages.map(m => {
    const segments = Math.ceil(m.text.length / 160);
    return { id: m.id, priority: m.priority, segments, costCents: segments * segmentPriceCents * (m.urgent ? 2 : 1) };
  });
  if (candidates.some(m => m.costCents > 10000000)) return { ok: false, code: "LIMIT_EXCEEDED" };
  candidates.sort((a, b) => b.priority - a.priority || compare(a.id, b.id));
  const sent: MessagePlan["sent"] = [];
  const deferred: string[] = [];
  let totalCents = 0;
  for (const m of candidates) {
    if (m.costCents <= budgetCents - totalCents) {
      sent.push({ id: m.id, segments: m.segments, costCents: m.costCents });
      totalCents += m.costCents;
    } else deferred.push(m.id);
  }
  return { ok: true, value: { sent, deferred, totalCents } };
}
