// Money is in integer cents throughout.

export const SHIPPING_FEE = 500;
export const FREE_SHIPPING_FROM = 5000;

export function subtotal(items) {
  let sum = 0;
  for (const item of items) {
    sum += item.price * item.qty;
  }
  return sum;
}

export function shipping(total) {
  if (total < FREE_SHIPPING_FROM) {
    return SHIPPING_FEE;
  }
  return 0;
}

export function applyDiscount(total, code) {
  if (code === "SAVE10") {
    return Math.round(total * 0.9);
  }
  if (code === "FREESHIP" && total >= FREE_SHIPPING_FROM) {
    return total - SHIPPING_FEE;
  }
  return total;
}

export function total(items, code) {
  const sum = subtotal(items);
  return applyDiscount(sum + shipping(sum), code);
}
