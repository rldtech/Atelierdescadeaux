import type { Quote } from "./checkout.js";
import type { Zone } from "./zones.js";

export function euros(amount: number): string {
  return `${amount.toFixed(2)} €`;
}

/** Human-readable receipt printed on the sleigh manifest. */
export function formatQuote(q: Quote): string {
  const zones: Zone[] = ["HOME", "EU", "NA", "WORLD"];
  const lines: string[] = [];
  for (const zone of zones) {
    const cost = q.byZone[zone];
    if (cost !== undefined) lines.push(`${zone}: ${euros(cost)}`);
  }
  if (q.discount > 0) lines.push(`Remise panier: -${euros(q.discount)}`);
  lines.push(`Total: ${euros(q.total)}`);
  return lines.join("\n");
}
