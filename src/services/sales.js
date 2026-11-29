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
  return {
    days,
    orders: delivered.length,
    revenue: delivered.reduce((sum, order) => {
      const amount = Number(order.totalAmount || order.total_amount || 0);
      return sum + (Number.isFinite(amount) ? amount : 0);
    }, 0)
  };
}

module.exports = { periodSales };
