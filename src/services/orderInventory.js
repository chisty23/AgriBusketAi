function restockedProduct(product, quantity) {
  if (!Number.isSafeInteger(product.stockQuantity) || product.stockQuantity < 0
      || !Number.isSafeInteger(quantity) || quantity <= 0) return null;
  const stockQuantity = product.stockQuantity + quantity;
  if (!Number.isSafeInteger(stockQuantity)) return null;
  return {
    stockQuantity,
    ...(stockQuantity > 0 && product.active !== false ? { stock: 'In stock' } : {})
  };
}

function stockRestorationUpdates(items, productsById, stockDeducted) {
  if (!Array.isArray(items) || !(productsById instanceof Map)) return null;
  if (stockDeducted === false) return [];
  const quantities = new Map();
  for (const item of items) {
    const productId = item && item.productId;
    const quantity = Number(item && item.quantity);
    if (typeof productId !== 'string' || !productId || !Number.isSafeInteger(quantity) || quantity <= 0) {
      return stockDeducted === true ? null : [];
    }
    const next = (quantities.get(productId) || 0) + quantity;
    if (!Number.isSafeInteger(next)) return null;
    quantities.set(productId, next);
  }

  const updates = [];
  for (const [productId, quantity] of quantities) {
    const product = productsById.get(productId);
    if (!product) {
      if (stockDeducted === true) return null;
      continue;
    }
    const update = restockedProduct(product, quantity);
    if (!update) {
      if (stockDeducted === true) return null;
      continue;
    }
    updates.push({ productId, update });
  }
  return updates;
}

function stockAfterReceipt(currentStock, acceptedUnits) {
  if (!Number.isSafeInteger(currentStock) || currentStock < 0
      || !Number.isSafeInteger(acceptedUnits) || acceptedUnits < 0) return null;
  const nextStock = currentStock + acceptedUnits;
  return Number.isSafeInteger(nextStock) ? nextStock : null;
}

module.exports = { restockedProduct, stockAfterReceipt, stockRestorationUpdates };
