import type { Activity, Price } from "../api/types";

export function estimate(rows: Activity[], prices: Price[]) {
  let cost = 0,
    priced = 0,
    events = 0;
  for (const row of rows) {
    if (!row.TokenEvents) continue;
    events += row.TokenEvents;
    const price = prices.find(
      (item) => item.model === row.Model && item.effective <= row.Day,
    );
    if (!price) continue;
    cost +=
      (Math.max(0, row.InputTokens - row.CachedTokens) * price.input +
        row.CachedTokens * price.cached +
        row.OutputTokens * price.output) /
      1e6;
    priced += row.TokenEvents;
  }
  return { cost, priced, events };
}
