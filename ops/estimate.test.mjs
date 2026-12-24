import { estimate } from "../web/estimate.mjs";
import assert from "node:assert/strict";
const rows = [
  {
    Model: "x",
    TokenEvents: 2,
    Day: "2026-01-01",
    InputTokens: 1e6,
    CachedTokens: 5e5,
    OutputTokens: 1e6,
  },
];
const prices = [
  { model: "x", effective: "2026-01-02", input: 8 },
  { model: "x", effective: "2026-01-01", input: 2, cached: 1, output: 3 },
];
assert.equal(estimate(rows, prices).cost, 4.5);
assert.equal(estimate(rows, []).priced, 0);
