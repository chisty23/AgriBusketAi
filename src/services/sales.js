function asDate(value) {
  if (value && typeof value.toDate === 'function') {
    const date = value.toDate();
    return date instanceof Date && !Number.isNaN(date.getTime()) ? date : null;
  }
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function periodSales(orders, days, now = new Date()) {
  const end = asDate(now);
  if (!Array.isArray(orders) || !Number.isInteger(days) || days < 1 || !end) {
    throw new TypeError('orders, a positive day count, and a valid current date are required.');
  }
  const start = end.getTime() - days * 86400000;
  const delivered = orders.filter(order => {
    if (!order || order.status !== 'Delivered') return false;
    const createdAt = asDate(order.createdAt || order.created_at);
    return createdAt && createdAt.getTime() >= start && createdAt.getTime() <= end.getTime();
  });
  const revenueCents = delivered.reduce((sum, order) => {
    const rawAmount = order.totalAmount ?? order.total_amount;
    const amount = Number(rawAmount);
    const cents = Math.round(amount * 100);
    if (rawAmount === undefined || rawAmount === null || !Number.isFinite(amount)
        || amount < 0 || !Number.isSafeInteger(cents)
        || !Number.isSafeInteger(sum + cents)) return sum;
    return sum + cents;
  }, 0);
  return {
    days,
    orders: delivered.length,
    revenue: revenueCents / 100
  };
}

function fulfilledProductUnits(orders) {
  if (!Array.isArray(orders)) throw new TypeError('orders must be an array.');
  const quantities = new Map();
  for (const order of orders) {
    if (!order || order.status !== 'Delivered' || !Array.isArray(order.items)) continue;
    for (const item of order.items) {
      if (!item || typeof item !== 'object') continue;
      const productId = String(item.productId || item.product_id || '').trim();
      const quantity = item.quantity;
      const currentUnits = quantities.get(productId) || 0;
      if (!productId || !Number.isSafeInteger(quantity) || quantity <= 0
          || !Number.isSafeInteger(currentUnits + quantity)) continue;
      quantities.set(productId, currentUnits + quantity);
    }
  }
  return [...quantities.entries()]
    .map(([productId, units]) => ({ productId, units }))
    .sort((a, b) => b.units - a.units || a.productId.localeCompare(b.productId));
}

module.exports = { fulfilledProductUnits, periodSales };
