import { describe, expect, it } from "vitest";
import { mutationScore } from "../src/index.js";

describe("mutationScore", () => {
  it("counts killed and timeout as detected over all mutants", () => {
    expect(mutationScore(6, 2, 2, 0)).toBe(80);
    expect(mutationScore(5, 3, 1, 1)).toBe(60);
  });

  it("returns 100 when every mutant is killed", () => {
    expect(mutationScore(12, 0, 0, 0)).toBe(100);
  });

  it("returns 0 when there are no mutants", () => {
    expect(mutationScore(0, 0, 0, 0)).toBe(0);
  });

  it("rounds to two decimals", () => {
    expect(mutationScore(1, 2, 0, 0)).toBe(33.33);
    expect(mutationScore(1, 0, 1, 1)).toBe(66.67);
    expect(mutationScore(1, 5, 0, 1)).toBe(14.29);
  });
});
