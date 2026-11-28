import type { MessagePlan, MessagesError, OutboundMessage, TourResult } from "./types";

const id = (v: unknown): v is string => typeof v === "string" && v.length > 0 && v.trim() === v;
const integer = (v: unknown, min: number, max: number): v is number =>
  typeof v === "number" && Number.isSafeInteger(v) && v >= min && v <= max;

export function planMessages(messages: OutboundMessage[], budgetCents: number, segmentPriceCents: number): TourResult<MessagePlan, MessagesError> {
  if (!Array.isArray(messages) || !integer(budgetCents, 0, 1000000000) ||
    !integer(segmentPriceCents, 0, 100000)) return { ok: false, code: "INVALID_INPUT" };
  for (const message of messages) {
    if (!message || typeof message !== "object" || !id(message.id) || typeof message.text !== "string" ||
      message.text.length < 1 || message.text.length > 10000 || !integer(message.priority, -1000, 1000) ||
      typeof message.urgent !== "boolean") return { ok: false, code: "INVALID_INPUT" };
  }
  if (new Set(messages.map(message => message.id)).size !== messages.length) return { ok: false, code: "DUPLICATE_ID" };
  const costed = messages.map(message => {
    const segments = Math.ceil(message.text.length / 160);
    return { message, segments, costCents: segments * segmentPriceCents * (message.urgent ? 2 : 1) };
  });
  if (costed.some(item => item.costCents > 10000000)) return { ok: false, code: "LIMIT_EXCEEDED" };
  costed.sort((a, b) => b.message.priority - a.message.priority ||
    (a.message.id < b.message.id ? -1 : a.message.id > b.message.id ? 1 : 0));
  const sent: MessagePlan["sent"] = [];
  const deferred: string[] = [];
  let totalCents = 0;
  for (const item of costed) {
    if (item.costCents <= budgetCents - totalCents) {
      sent.push({ id: item.message.id, segments: item.segments, costCents: item.costCents });
      totalCents += item.costCents;
    } else deferred.push(item.message.id);
  }
  return { ok: true, value: { sent, deferred, totalCents } };
}
