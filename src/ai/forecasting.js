const excludedStatuses = new Set(['Cancelled', 'Failed', 'Skipped']);

function asDate(value) {
  if (value && typeof value.toDate === 'function') return value.toDate();
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function forecastDemand(orders, productIds, options) {
  const weeks = options && options.weeks !== undefined ? options.weeks : 4;
  const now = options && options.now ? asDate(options.now) : new Date();
  if (!Number.isInteger(weeks) || weeks < 1 || weeks > 52 || !now) {
    throw new TypeError('weeks must be an integer from 1 to 52 and now must be a valid date.');
  }

  const start = new Date(now.getTime() - weeks * 7 * 24 * 60 * 60 * 1000);
  const totals = new Map(productIds.map(id => [id, 0]));
  const activeWeeks = new Set();

  for (const order of orders) {
    if (!order || order.status !== 'Delivered' || excludedStatuses.has(order.status)) continue;
    const createdAt = asDate(order.createdAt || order.created_at);
    if (!createdAt || createdAt < start || createdAt > now) continue;

    activeWeeks.add(Math.floor((now.getTime() - createdAt.getTime()) / (7 * 24 * 60 * 60 * 1000)));
    for (const item of order.items || []) {
      const id = item.productId || item.product_id || item.id;
      const quantity = Number(item.quantity);
      if (totals.has(id) && Number.isFinite(quantity) && quantity > 0) {
        totals.set(id, totals.get(id) + quantity);
      }
    }
  }

  const enoughHistory = activeWeeks.size >= 2;
  return productIds.map(productId => {
    const units = totals.get(productId) || 0;
    return {
      productId,
      horizonDays: weeks * 7,
      observedUnits: units,
      observedWeeks: activeWeeks.size,
      forecastUnits: enoughHistory ? Math.ceil(units / weeks) : null,
      status: enoughHistory ? 'forecast' : 'insufficient_history'
    };
  });
}

module.exports = { forecastDemand };
