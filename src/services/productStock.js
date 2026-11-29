function resolveProductStockUpdate(currentProduct, requestedStock, requestedQuantity) {
  if (!currentProduct || typeof currentProduct !== 'object') return null;
  if (requestedQuantity === undefined && requestedStock === 'Unavailable'
      && (!Number.isSafeInteger(currentProduct.stockQuantity) || currentProduct.stockQuantity < 0)) {
    return { stock: 'Unavailable' };
  }
  if (requestedStock === undefined && requestedQuantity === undefined
      && (!Number.isSafeInteger(currentProduct.stockQuantity) || currentProduct.stockQuantity < 0)) return {};
  const quantity = requestedQuantity === undefined ? currentProduct.stockQuantity : requestedQuantity;
  if (!Number.isSafeInteger(quantity) || quantity < 0) return null;
  if (requestedStock !== undefined && !['In stock', 'Low stock', 'Unavailable'].includes(requestedStock)) return null;
  if (quantity === 0 && requestedStock && requestedStock !== 'Unavailable') return null;
  const update = {};
  if (requestedQuantity !== undefined) update.stockQuantity = quantity;
  if (quantity === 0) update.stock = 'Unavailable';
  else if (requestedStock !== undefined) update.stock = requestedStock;
  else if (requestedQuantity !== undefined && currentProduct.stock === 'Unavailable') update.stock = 'In stock';
  else if (quantity > 0 && !['In stock', 'Low stock', 'Unavailable'].includes(currentProduct.stock)) update.stock = 'In stock';
  return update;
}
module.exports = { resolveProductStockUpdate };
