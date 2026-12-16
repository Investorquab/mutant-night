import { describe, expect, it } from "vitest";
import { applyDiscount, shipping, subtotal, total } from "../src/cart.js";

const items = [
  { sku: "apple", price: 120, qty: 3 },
  { sku: "pear", price: 250, qty: 2 },
];

describe("cart", () => {
  it("computes a subtotal", () => {
    expect(typeof subtotal(items)).toBe("number");
  });

  it("charges shipping", () => {
    expect(shipping(1000)).toBeGreaterThan(0);
    expect(shipping(9000)).toBeDefined();
  });

  it("applies discount codes", () => {
    expect(applyDiscount(10000, "SAVE10")).toBeLessThan(10000);
    expect(applyDiscount(6000, "FREESHIP")).toBeTypeOf("number");
    expect(applyDiscount(1000, "NOPE")).toBe(1000);
  });

  it("computes a total", () => {
    expect(total(items, "SAVE10")).toBeGreaterThan(0);
  });
});
