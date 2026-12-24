import { describe, expect, it } from "vitest";
import { estimate } from "./estimate";
import type { Activity, Price } from "../api/types";

const rows = [
  {
    Model: "x",
    TokenEvents: 2,
    Day: "2026-01-01",
    InputTokens: 1e6,
    CachedTokens: 5e5,
    OutputTokens: 1e6,
  },
] as Activity[];

const prices: Price[] = [
  { model: "x", effective: "2026-01-02", input: 8, output: 0, cached: 0 },
  { model: "x", effective: "2026-01-01", input: 2, cached: 1, output: 3 },
];

describe("estimate", () => {
  it("uses the latest matching tariff and subtracts cache", () => {
    expect(estimate(rows, prices).cost).toBe(4.5);
  });

  it("does not invent cost without a tariff", () => {
    expect(estimate(rows, []).priced).toBe(0);
  });
});
