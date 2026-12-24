export function estimate(rows, prices) {
  let cost = 0,
    priced = 0,
    events = 0;
  for (const r of rows) {
    if (!r.TokenEvents) continue;
    events += r.TokenEvents;
    const p = prices.find((x) => x.model === r.Model && x.effective <= r.Day);
    if (!p) continue;
    cost +=
      (Math.max(0, r.InputTokens - r.CachedTokens) * p.input +
        r.CachedTokens * p.cached +
        r.OutputTokens * p.output) /
      1e6;
    priced += r.TokenEvents;
  }
  return { cost, priced, events };
}
