function isAssignedCourier(delivery, uid) {
  return Boolean(delivery && typeof uid === 'string' && uid.length > 0
    && delivery.assignedCourierUid === uid);
}

function isActiveCourierProfile(profile) {
  return Boolean(profile && profile.role === 'delivery'
    && (!profile.status || String(profile.status).toLowerCase() === 'active'));
}

function validateDeliveryCompletion(delivery, order, uid) {
  if (!delivery) return { status: 404, message: 'Delivery not found.' };
  if (!isAssignedCourier(delivery, uid)) return { status: 403, message: 'This delivery is not assigned to your account.' };
  if (!order) return { status: 404, message: 'The linked order was not found.' };
  if (!delivery.orderId || delivery.orderId !== order.id) {
    return { status: 409, message: 'This delivery is not linked to the expected order.' };
  }
  if (delivery.status !== 'Dispatched' || order.status !== 'Dispatched') {
    return { status: 409, message: 'Only a dispatched delivery linked to a dispatched order can be completed.' };
  }
  return null;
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

module.exports = { isAssignedCourier, isActiveCourierProfile, validateDeliveryCompletion, failedDeliveryRetryUpdates };
