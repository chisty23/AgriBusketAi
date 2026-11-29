function validOrderItems(items) {
  return Array.isArray(items) && items.length > 0 && items.length <= 50
    && items.every(item => item && typeof (item.productId || item.id) === 'string'
      && (item.productId || item.id).trim().length > 0
      && (item.productId || item.id).trim().length <= 128
      && Number.isInteger(Number(item.quantity))
      && Number(item.quantity) > 0 && Number(item.quantity) <= 100);
}

function aggregateOrderItems(items) {
  const quantities = new Map();
  for (const item of items) {
    const id = (item.productId || item.id).trim();
    quantities.set(id, (quantities.get(id) || 0) + Number(item.quantity));
  }
  if ([...quantities.values()].some(quantity => quantity > 100)) {
    throw new TypeError('Combined quantity for a product cannot exceed 100.');
  }
  return quantities;
}

function calculateOrderItems(quantities, productsById) {
  const orderItems = [];
  for (const [productId, quantity] of quantities.entries()) {
    const product = productsById.get(productId);
    if (!product || product.active === false || product.stock === 'Unavailable') {
      const error = new Error(`Product "${productId}" is unavailable.`);
      error.status = 409;
      throw error;
    }
    if (product.stockQuantity === undefined) {
      const error = new Error(`Product "${product.name}" has no verified stock quantity. Contact the store before ordering.`);
      error.status = 409;
      throw error;
    }
    if (!Number.isSafeInteger(product.stockQuantity) || product.stockQuantity < 0) {
      const error = new Error(`Product "${product.name}" has an invalid stock quantity.`);
      error.status = 409;
      throw error;
    }
    if (Number.isSafeInteger(product.stockQuantity) && product.stockQuantity < quantity) {
      const error = new Error(`Insufficient stock for "${product.name}".`);
      error.status = 409;
      throw error;
    }
    const unitPrice = Number(product.price);
    if (!Number.isFinite(unitPrice) || unitPrice <= 0) {
      const error = new Error(`Product "${productId}" has an invalid price.`);
      error.status = 409;
      throw error;
    }
    const totalPrice = Math.round((unitPrice * quantity + Number.EPSILON) * 100) / 100;
    orderItems.push({
      productId,
      productName: product.name,
      detail: product.detail || '',
      quantity,
      unitPrice,
      totalPrice
    });
  }
  return orderItems;
}

function calculateOrderTotals(orderItems) {
  const subtotal = Math.round(orderItems.reduce((sum, item) => sum + item.totalPrice, 0) * 100) / 100;
  const deliveryFee = subtotal > 0 ? 40 : 0;
  return { subtotal, deliveryFee, totalAmount: subtotal + deliveryFee };
}

module.exports = {
  aggregateOrderItems,
  calculateOrderItems,
  calculateOrderTotals,
  validOrderItems
};
