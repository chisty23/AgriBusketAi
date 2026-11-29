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

function stockAfterReceipt(currentStock, acceptedUnits) {
  if (!Number.isSafeInteger(currentStock) || currentStock < 0
      || !Number.isSafeInteger(acceptedUnits) || acceptedUnits < 0) return null;
  const nextStock = currentStock + acceptedUnits;
  return Number.isSafeInteger(nextStock) ? nextStock : null;
}

module.exports = { restockedProduct, stockAfterReceipt };
