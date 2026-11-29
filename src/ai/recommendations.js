function recommendBasket(products, orders, budget, preferredProductIds) {
  if (!Number.isFinite(budget) || budget < 0) {
    throw new TypeError('budget must be a non-negative number.');
  }
  const frequency = new Map();
  for (const order of orders) {
    if (['Cancelled', 'Failed', 'Skipped'].includes(order.status)) continue;
    for (const item of order.items || []) {
      const id = item.productId || item.product_id || item.id;
      frequency.set(id, (frequency.get(id) || 0) + Number(item.quantity || 0));
    }
  }

  const preferred = new Set(preferredProductIds || []);
  const ranked = products
    .filter(product => product.active !== false
      && product.stock !== 'Unavailable'
      && (product.stockQuantity === undefined
        || (Number.isSafeInteger(product.stockQuantity) && product.stockQuantity > 0))
      && Number.isFinite(product.price) && product.price > 0)
    .sort((a, b) =>
      Number(preferred.has(b.id)) - Number(preferred.has(a.id))
      || (frequency.get(b.id) || 0) - (frequency.get(a.id) || 0)
      || a.id.localeCompare(b.id));

  let remaining = budget;
  const items = [];
  for (const product of ranked) {
    if (product.price > remaining) continue;
    const affordableQuantity = Math.floor(remaining / product.price);
    const availableQuantity = product.stockQuantity === undefined
      ? affordableQuantity
      : product.stockQuantity;
    const quantity = Math.min(affordableQuantity, availableQuantity);
    if (quantity <= 0) continue;
    items.push({ productId: product.id, quantity, unitPrice: product.price });
    remaining -= quantity * product.price;
  }
  return {
    items,
    total: budget - remaining,
    remainingBudget: remaining,
    basis: orders.length ? 'purchase_history_and_preferences' : 'preferences_only'
  };
}

module.exports = { recommendBasket };
