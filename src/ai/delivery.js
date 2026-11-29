const terminalStatuses = new Set(['Delivered', 'Failed', 'Cancelled']);

function groupDeliveriesByArea(deliveries) {
  const groups = new Map();
  for (const delivery of deliveries) {
    if (terminalStatuses.has(delivery.status)) continue;
    const area = String(delivery.clusterArea || delivery.cluster_area || delivery.clusterRoute || delivery.cluster_route || 'Area not set').trim();
    if (!groups.has(area)) groups.set(area, []);
    groups.get(area).push(delivery.id);
  }
  return [...groups.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([area, deliveryIds]) => ({ area, deliveryIds }));
}

module.exports = { groupDeliveriesByArea };
