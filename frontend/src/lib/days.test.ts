import { describe, expect, it } from "vitest";
import { parseDays } from "./days";

describe("parseDays", () => {
  it("keeps the allowed report periods", () => {
    expect(parseDays("14")).toBe(14);
    expect(parseDays(90)).toBe(90);
  });

  it("falls back to 7 days for unknown values", () => {
    expect(parseDays("foo")).toBe(7);
    expect(parseDays(null)).toBe(7);
    expect(parseDays(3)).toBe(7);
  });
});
