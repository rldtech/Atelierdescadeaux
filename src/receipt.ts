import type { Quote } from "./checkout.js";

export function euros(amount: number): string {
  return `${amount.toFixed(2)} €`;
}

/** Human-readable receipt printed on the sleigh manifest. */
export function formatQuote(q: Quote): string {
  const lines = q.lines.map((line) => `- ${line.giftName} (${line.giftId}): ${euros(line.cost)}`);
  lines.push(`Total: ${euros(q.total)}`);
  return lines.join("\n");
}
