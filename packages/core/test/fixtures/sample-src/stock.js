// Stock is a plain object: { sku: quantity on hand }.
// Items are [{ sku, qty }].

export function canFulfil(stock, items) {
  for (const item of items) {
    const onHand = stock[item.sku] ?? 0;
    if (onHand < item.qty) {
      return false;
    }
  }
  return true;
}

export function reserve(stock, items) {
  const next = { ...stock };
  for (const item of items) {
    const onHand = next[item.sku] ?? 0;
    if (onHand < item.qty) {
      throw new Error(`not enough stock for ${item.sku}: have ${onHand}, need ${item.qty}`);
    }
    next[item.sku] = onHand - item.qty;
  }
  return next;
}
