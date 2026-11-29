function isAssignedCourier(delivery, uid) {
  return Boolean(delivery && typeof uid === 'string' && uid.length > 0
    && delivery.assignedCourierUid === uid);
}

function isActiveCourierProfile(profile) {
  return Boolean(profile && profile.role === 'delivery'
    && (!profile.status || String(profile.status).toLowerCase() === 'active'));
}

function failedDeliveryRetryUpdates(delivery, order) {
  if (!delivery || !order || delivery.status !== 'Failed' || order.status !== 'Failed'
      || !delivery.orderId || delivery.orderId !== order.id) return null;
  return {
    delivery: {
      status: 'Queued',
      assignedCourierUid: null,
      assignedCourierName: null,
      assignedAt: null
    },
    order: { status: 'Preparing' }
  };
}

module.exports = { isAssignedCourier, isActiveCourierProfile, failedDeliveryRetryUpdates };
