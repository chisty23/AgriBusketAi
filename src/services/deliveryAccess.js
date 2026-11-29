function isAssignedCourier(delivery, uid) {
  return Boolean(delivery && typeof uid === 'string' && uid.length > 0
    && delivery.assignedCourierUid === uid);
}

module.exports = { isAssignedCourier };
