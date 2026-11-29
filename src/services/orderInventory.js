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

module.exports = { restockedProduct };
