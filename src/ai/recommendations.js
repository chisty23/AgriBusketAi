function recommendBasket(products, orders, budget, preferredProductIds) {
  if (!Number.isFinite(budget) || budget < 0) {
    throw new TypeError('budget must be a non-negative number.');
  }
  const frequency = new Map();
  let hasPurchaseHistory = false;
  for (const order of orders) {
    if (order.status !== 'Delivered') continue;
    for (const item of order.items || []) {
      const id = String(item.productId || item.product_id || item.id || '').trim();
      const quantity = item.quantity;
      const currentUnits = frequency.get(id) || 0;
      if (id && Number.isSafeInteger(quantity) && quantity > 0 && quantity <= 100
          && Number.isSafeInteger(currentUnits + quantity)) {
        frequency.set(id, currentUnits + quantity);
        hasPurchaseHistory = true;
      }
    }
  }

  const preferred = new Set(preferredProductIds || []);
  const ranked = products
    .filter(product => product.active !== false
      && product.stock !== 'Unavailable'
      && Number.isSafeInteger(product.stockQuantity)
      && product.stockQuantity > 0
      && Number.isFinite(product.price) && product.price > 0)
    .sort((a, b) =>
      Number(preferred.has(b.id)) - Number(preferred.has(a.id))
      || (frequency.get(b.id) || 0) - (frequency.get(a.id) || 0)
      || String(a.name || a.id).localeCompare(String(b.name || b.id)));

  let remaining = budget;
  const items = [];
  for (const product of ranked) {
    if (product.price > remaining) continue;
    const affordableQuantity = Math.floor(remaining / product.price);
    const quantity = Math.min(affordableQuantity, product.stockQuantity);
    if (quantity <= 0) continue;
    items.push({ productId: product.id, quantity, unitPrice: product.price });
    remaining -= quantity * product.price;
  }
  return {
    items,
    total: budget - remaining,
    remainingBudget: remaining,
    basis: hasPurchaseHistory ? 'purchase_history' : 'catalogue_order'
  };
}

module.exports = { recommendBasket };
