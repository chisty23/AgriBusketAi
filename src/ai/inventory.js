function lotExpiryDate(lot) {
  const value = lot && (lot.expiryDate || lot.expiry_date);
  if (!value) return null;
  const date = value && typeof value.toDate === 'function'
    ? value.toDate()
    : value instanceof Date ? value : new Date(value);
  return date instanceof Date && !Number.isNaN(date.getTime()) ? date : null;
}

function analyzeInventory(products, stockLots, options) {
  const now = options && options.now ? new Date(options.now) : new Date();
  const lowStock = products
    .filter(product => product.active !== false)
    .filter(product => product.stock === 'Low stock'
      || product.stockQuantity === 0
      || (Number.isSafeInteger(product.stockQuantity) && product.stockQuantity > 0
        && Number.isFinite(product.reorderPoint)
        && product.stockQuantity <= product.reorderPoint))
    .map(product => ({
      productId: product.id,
      productName: product.name || product.id,
      stock: product.stockQuantity ?? null,
      status: product.stockQuantity === 0 ? 'Out of stock' : 'Low stock'
    }));

  const spoilageRisks = (stockLots || []).flatMap(lot => {
    const expiry = lotExpiryDate(lot);
    if (!expiry) return [];
    const millisecondsUntilExpiry = expiry.getTime() - now.getTime();
    const daysUntilExpiry = Math.ceil(millisecondsUntilExpiry / 86400000);
    if (daysUntilExpiry > 14) return [];
    return [{
      productId: lot.productId,
      lotId: lot.id,
      daysUntilExpiry,
      quantity: Number.isFinite(lot.quantity) ? lot.quantity : null,
      risk: millisecondsUntilExpiry <= 0 ? 'expired' : daysUntilExpiry <= 3 ? 'high' : daysUntilExpiry <= 7 ? 'medium' : 'low'
    }];
  });

  const lots = stockLots || [];
  const lotsWithExpiry = lots.filter(lot => lotExpiryDate(lot)).length;
  return {
    lowStock,
    spoilageRisks,
    stockLotCount: lots.length,
    lotsMissingExpiry: lots.length - lotsWithExpiry,
    spoilageDataAvailable: lotsWithExpiry > 0
  };
}

module.exports = { analyzeInventory };
