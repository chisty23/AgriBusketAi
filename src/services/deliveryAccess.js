function isAssignedCourier(delivery, uid) {
  return Boolean(delivery && typeof uid === 'string' && uid.length > 0
    && delivery.assignedCourierUid === uid);
}

function isActiveCourierProfile(profile) {
  return Boolean(profile && profile.role === 'delivery'
    && (!profile.status || String(profile.status).toLowerCase() === 'active'));
}

function validateDeliveryAssignment(delivery, order) {
  if (!delivery) return { status: 404, message: 'Delivery not found.' };
  if (!order) return { status: 404, message: 'The linked order was not found.' };
  if (delivery.orderId && delivery.orderId !== order.id) {
    return { status: 409, message: 'This delivery is not linked to the expected order.' };
  }
  if (delivery.status === 'Queued'
      && !['Received', 'Confirmed', 'Preparing'].includes(order.status)) {
    return { status: 409, message: 'A queued delivery must be linked to an order awaiting dispatch.' };
  }
  if (delivery.status === 'Dispatched' && order.status !== 'Dispatched') {
    return { status: 409, message: 'A dispatched delivery must be linked to a dispatched order.' };
  }
  if (!['Queued', 'Dispatched'].includes(delivery.status)) {
    return { status: 409, message: 'Only queued or dispatched deliveries can be assigned.' };
  }
  return null;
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

function deliveryOutcomeNote(status, note) {
  return status === 'Failed' ? String(note || '').trim() : null;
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

module.exports = { isAssignedCourier, isActiveCourierProfile, validateDeliveryAssignment, validateDeliveryCompletion, deliveryOutcomeNote, failedDeliveryRetryUpdates };
