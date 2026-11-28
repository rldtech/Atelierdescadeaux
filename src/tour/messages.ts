import type { OutboundMessage, MessagePlan, MessagesError, TourResult } from "./types";

const integer = (n: unknown, min: number, max: number): n is number =>
  typeof n === "number" && Number.isSafeInteger(n) && n >= min && n <= max;
const id = (s: unknown): s is string => typeof s === "string" && s.length > 0 && s.trim() === s;
const compare = (a: string, b: string): number => a < b ? -1 : a > b ? 1 : 0;

export function planMessages(messages: OutboundMessage[], budgetCents: number, segmentPriceCents: number): TourResult<MessagePlan, MessagesError> {
  if (!Array.isArray(messages) || !integer(budgetCents, 0, 1_000_000_000) || !integer(segmentPriceCents, 0, 100000) ||
    Array.from(messages).some(m => !m || typeof m !== "object" || Array.isArray(m) || !id(m.id) ||
      typeof m.text !== "string" || m.text.length === 0 || m.text.length > 10000 ||
      !integer(m.priority, -1000, 1000) || typeof m.urgent !== "boolean")) {
    return { ok: false, code: "INVALID_INPUT" };
  }
  if (new Set(messages.map(m => m.id)).size !== messages.length) return { ok: false, code: "DUPLICATE_ID" };
  const priced = messages.map(m => {
    const segments = Math.ceil(m.text.length / 160);
    return { message: m, segments, costCents: segments * segmentPriceCents * (m.urgent ? 2 : 1) };
  });
  if (priced.some(m => m.costCents > 10_000_000)) return { ok: false, code: "LIMIT_EXCEEDED" };
  const sent: MessagePlan["sent"] = [];
  const deferred: string[] = [];
  let totalCents = 0;
  for (const { message, segments, costCents } of priced.sort((a, b) =>
    b.message.priority - a.message.priority || compare(a.message.id, b.message.id))) {
    if (costCents <= budgetCents - totalCents) {
      sent.push({ id: message.id, segments, costCents });
      totalCents += costCents;
    } else deferred.push(message.id);
  }
  return { ok: true, value: { sent, deferred, totalCents } };
}
