import { describe, expect, it } from "vitest";
import { duration } from "./format";

describe("duration", () => {
  it("formats seconds and hours", () => {
    expect(duration(12)).toBe("12 с");
    expect(duration(3660)).toBe("1 ч 1 мин");
  });
});
