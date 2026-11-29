const test = require('node:test');
const assert = require('node:assert/strict');
const { calculateOrderItems, validOrderItems } = require('../src/services/orders');
const { isAssignedCourier, isActiveCourierProfile, validateDeliveryAssignment, validateDeliveryCompletion, deliveryOutcomeNote } = require('../src/services/deliveryAccess');
const { canDeleteAccount } = require('../src/services/accountDeletion');
const { isAuthorizedProfile } = require('../src/services/profileAccess');
const { fulfilledProductUnits, periodSales } = require('../src/services/sales');

test('orders reject products without a verified stock quantity', () => {
  const products = new Map([['rice', { name: 'Rice', price: 100 }]]);
  assert.throws(
    () => calculateOrderItems(new Map([['rice', 1]]), products),
    { status: 409, message: /no verified stock quantity/i }
  );
});

test('orders reject malformed stock quantities instead of treating them as unlimited', () => {
  for (const stockQuantity of [1.5, -1, Number.MAX_SAFE_INTEGER + 1, '10']) {
    const products = new Map([['rice', { name: 'Rice', price: 100, stockQuantity }]]);
    assert.throws(
      () => calculateOrderItems(new Map([['rice', 1]]), products),
      { status: 409 }
    );
  }
});

test('orders reject quantities above the recorded stock', () => {
  const products = new Map([['rice', { name: 'Rice', price: 100, stockQuantity: 2 }]]);
  assert.throws(
    () => calculateOrderItems(new Map([['rice', 3]]), products),
    { status: 409, message: /insufficient stock/i }
  );
});

test('courier assignment requires a matching order and delivery state', () => {
  const queued = { id: 'order-1', orderId: 'order-1', status: 'Queued' };
  const preparing = { id: 'order-1', status: 'Preparing' };
  const dispatched = { id: 'order-1', orderId: 'order-1', status: 'Dispatched' };
  const dispatchedOrder = { id: 'order-1', status: 'Dispatched' };
  assert.equal(validateDeliveryAssignment(queued, preparing), null);
  assert.equal(validateDeliveryAssignment({ id: 'order-1', status: 'Queued' }, preparing), null);
  assert.equal(validateDeliveryAssignment(dispatched, dispatchedOrder), null);
  assert.equal(validateDeliveryAssignment(queued, { ...preparing, status: 'Cancelled' }).status, 409);
  assert.equal(validateDeliveryAssignment(dispatched, preparing).status, 409);
  assert.equal(validateDeliveryAssignment(queued, null).status, 404);
  assert.equal(validateDeliveryAssignment({ ...queued, orderId: 'other' }, preparing).status, 409);
});

test('courier completion requires a matching dispatched order and delivery', () => {
  const delivery = { id: 'order-1', orderId: 'order-1', status: 'Dispatched', assignedCourierUid: 'courier-1' };
  const order = { id: 'order-1', status: 'Dispatched' };
  assert.equal(validateDeliveryCompletion(delivery, order, 'courier-1'), null);
  assert.equal(validateDeliveryCompletion(delivery, null, 'courier-1').status, 404);
  assert.equal(validateDeliveryCompletion({ ...delivery, orderId: 'other' }, order, 'courier-1').status, 409);
  assert.equal(validateDeliveryCompletion(delivery, { ...order, status: 'Preparing' }, 'courier-1').status, 409);
  assert.equal(validateDeliveryCompletion(delivery, order, 'other-courier').status, 403);
});

test('a courier can only act on a delivery assigned to that exact account', () => {
  const delivery = { assignedCourierUid: 'courier-123' };
  assert.equal(isAssignedCourier(delivery, 'courier-123'), true);
  assert.equal(isAssignedCourier(delivery, 'courier-456'), false);
  assert.equal(isAssignedCourier(delivery, ''), false);
  assert.equal(isAssignedCourier(null, 'courier-123'), false);
});


test('account deletion waits until failed deliveries are retried or formally closed', () => {
  assert.equal(canDeleteAccount([{ status: 'Delivered' }], [{ status: 'Delivered' }]), true);
  assert.equal(canDeleteAccount([{ status: 'Failed' }], [{ status: 'Failed' }]), false);
  assert.equal(canDeleteAccount([{ status: 'Preparing' }], []), false);
  assert.equal(canDeleteAccount([{ status: 'Delivered' }], [{ status: 'Dispatched' }]), false);
  assert.equal(canDeleteAccount([{ status: 'Cancelled' }], [{ status: 'Cancelled' }]), true);
  assert.equal(canDeleteAccount([{ status: 'Cancelled' }], [{ status: 'Failed' }]), false);
  assert.equal(canDeleteAccount([], []), true);
});

test('authenticated API access requires an active profile with a matching role', () => {
  assert.equal(isAuthorizedProfile({ role: 'customer', status: 'Active' }, 'customer'), true);
  assert.equal(isAuthorizedProfile({ role: 'operations', status: 'Active' }, 'operations'), true);
  assert.equal(isAuthorizedProfile({ role: 'delivery' }, 'delivery'), true);
  assert.equal(isAuthorizedProfile({ role: 'customer', status: 'Deletion pending' }, 'customer'), false);
  assert.equal(isAuthorizedProfile({ role: 'customer', status: 'Active' }, 'operations'), false);
  assert.equal(isAuthorizedProfile({ role: 'operations', status: 'Active' }, 'customer'), false);
  assert.equal(isAuthorizedProfile(null, 'customer'), false);
});

test('failed courier completion reason is stored for customer order history', () => {
  assert.equal(deliveryOutcomeNote('Failed', '  Customer was not available  '), 'Customer was not available');
  assert.equal(deliveryOutcomeNote('Delivered', ''), null);
});

test('inactive and non-delivery accounts cannot receive courier assignments', () => {
  assert.equal(isActiveCourierProfile({ role: 'delivery', status: 'active' }), true);
  assert.equal(isActiveCourierProfile({ role: 'delivery' }), true);
  assert.equal(isActiveCourierProfile({ role: 'delivery', status: 'disabled' }), false);
  assert.equal(isActiveCourierProfile({ role: 'delivery', status: 'Deletion pending' }), false);
  assert.equal(isActiveCourierProfile({ role: 'customer', status: 'active' }), false);
  assert.equal(isActiveCourierProfile(null), false);
});

const { resolveProductStockUpdate } = require('../src/services/productStock');

test('order item aggregation trims product identifiers before stock lookup', () => {
  const { aggregateOrderItems } = require('../src/services/orders');
  assert.deepEqual(
    [...aggregateOrderItems([{ productId: ' rice ', quantity: 1 }, { id: 'rice', quantity: 2 }])],
    [['rice', 3]]
  );
});

test('order items reject oversized product identifiers', () => {
  assert.equal(validOrderItems([{ productId: 'x'.repeat(129), quantity: 1 }]), false);
  assert.equal(validOrderItems([{ productId: 'valid-id', quantity: 1 }]), true);
});

test('product stock labels cannot claim availability when numeric stock is zero', () => {
  assert.deepEqual(resolveProductStockUpdate({ stock: 'In stock' }), {});
  assert.deepEqual(resolveProductStockUpdate({ stock: 'Unverified' }), {});
  assert.deepEqual(resolveProductStockUpdate({ stock: 'Unverified' }, 'Unavailable'), { stock: 'Unavailable' });
  assert.deepEqual(resolveProductStockUpdate({ stockQuantity: 5 }), { stock: 'In stock' });
  assert.deepEqual(resolveProductStockUpdate({ stockQuantity: 5, stock: 'Unavailable' }), {});
  assert.deepEqual(resolveProductStockUpdate({ stock: 'Unverified' }, undefined, 5), { stockQuantity: 5, stock: 'In stock' });
  assert.equal(resolveProductStockUpdate({ stockQuantity: 0, stock: 'Unavailable' }, 'In stock'), null);
  assert.equal(resolveProductStockUpdate({ stockQuantity: 0, stock: 'Unavailable' }, 'Low stock'), null);
  assert.deepEqual(resolveProductStockUpdate({ stockQuantity: 0, stock: 'Unavailable' }), { stock: 'Unavailable' });
  assert.deepEqual(resolveProductStockUpdate({ stockQuantity: 0, stock: 'Unavailable' }, undefined, 5), { stockQuantity: 5, stock: 'In stock' });
  assert.deepEqual(resolveProductStockUpdate({ stockQuantity: 8, stock: 'In stock' }, undefined, 0), { stockQuantity: 0, stock: 'Unavailable' });
  assert.deepEqual(resolveProductStockUpdate({ stockQuantity: 8, stock: 'In stock' }, 'Unavailable'), { stock: 'Unavailable' });
});


test('sales reports include Firestore Timestamp values in the selected period', () => {
  const now = new Date('2026-11-29T12:00:00.000Z');
  const recent = new Date('2026-11-20T12:00:00.000Z');
  const old = new Date('2026-10-01T12:00:00.000Z');
  const timestamp = date => ({ toDate: () => date });
  const result = periodSales([
    { status: 'Delivered', createdAt: timestamp(recent), totalAmount: 120 },
    { status: 'Delivered', createdAt: recent.toISOString(), totalAmount: 80 },
    { status: 'Delivered', createdAt: timestamp(old), totalAmount: 900 },
    { status: 'Failed', createdAt: timestamp(recent), totalAmount: 500 }
  ], 28, now);
  assert.deepEqual(result, { days: 28, orders: 2, revenue: 200 });
});


test('period sales ignores invalid revenue amounts and keeps totals in safe cents', () => {
  const now = new Date('2026-11-29T00:00:00Z');
  const result = periodSales([
    { status: 'Delivered', createdAt: now, totalAmount: 100.25 },
    { status: 'Delivered', createdAt: now, total_amount: 50.10 },
    { status: 'Delivered', createdAt: now, totalAmount: -500 },
    { status: 'Delivered', createdAt: now, totalAmount: 'not-money' },
    { status: 'Delivered', createdAt: now, totalAmount: Number.MAX_SAFE_INTEGER },
    { status: 'Failed', createdAt: now, totalAmount: 999 }
  ], 7, now);
  assert.equal(result.orders, 5);
  assert.equal(result.revenue, 150.35);
});

test('sales totals ignore malformed product quantities and normalize product identifiers', () => {
  const result = fulfilledProductUnits([
    { status: 'Delivered', items: [
      { productId: ' rice ', quantity: 2 },
      { product_id: 'rice', quantity: 3 },
      { productId: 'rice', quantity: '100' },
      { productId: 'rice', quantity: -4 },
      { productId: 'rice', quantity: 1.5 },
      { productId: '', quantity: 10 },
      { productId: 'beans', quantity: 0 },
      { productId: 'overflow', quantity: Number.MAX_SAFE_INTEGER },
      { productId: 'overflow', quantity: 1 }
    ] },
    { status: 'Failed', items: [{ productId: 'rice', quantity: 50 }] },
    { status: 'Delivered', items: null }
  ]);
  assert.deepEqual(result, [
    { productId: 'overflow', units: Number.MAX_SAFE_INTEGER },
    { productId: 'rice', units: 5 }
  ]);
});
