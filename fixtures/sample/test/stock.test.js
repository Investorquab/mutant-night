import { describe, expect, it } from "vitest";
import { canFulfil, reserve } from "../src/stock.js";

const stock = { apple: 5, pear: 1 };

describe("stock", () => {
  it("checks whether an order can be fulfilled", () => {
    expect(canFulfil(stock, [{ sku: "apple", qty: 2 }])).toBe(true);
    canFulfil(stock, [{ sku: "pear", qty: 3 }]);
  });

  it("reserves stock", () => {
    expect(reserve(stock, [{ sku: "apple", qty: 2 }])).toBeTruthy();
  });

  it("throws on a shortfall", () => {
    expect(() => reserve(stock, [{ sku: "pear", qty: 3 }])).toThrow();
  });
});
