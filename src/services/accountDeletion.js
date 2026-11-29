const terminalOrderStatuses = new Set(['Delivered', 'Failed', 'Cancelled']);
const terminalDeliveryStatuses = new Set(['Delivered', 'Failed', 'Cancelled']);

function canDeleteAccount(orders, deliveries) {
  return Array.isArray(orders) && Array.isArray(deliveries)
    && orders.every(order => terminalOrderStatuses.has(order.status))
    && deliveries.every(delivery => terminalDeliveryStatuses.has(delivery.status));
}

module.exports = { canDeleteAccount };
