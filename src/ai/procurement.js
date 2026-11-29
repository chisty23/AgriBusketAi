function recommendProcurement(forecasts, products, constraints) {
  const options = constraints || {};
  const productById = new Map(products.map(product => [product.id, product]));
  return forecasts.map(forecast => {
    const product = productById.get(forecast.productId);
    const stock = product && Number.isSafeInteger(product.stockQuantity)
      && product.stockQuantity >= 0
      ? product.stockQuantity
      : null;
    const productConstraints = product && product.procurementConstraints || {};
    const safetyStock = Number(productConstraints.safetyStock ?? options.safetyStock ?? 0);
    const packSize = Number(productConstraints.packSize ?? options.packSize ?? 1);
    const minimumOrder = Number(productConstraints.minimumOrder ?? options.minimumOrder ?? 0);
    const maximumOrder = Number(productConstraints.maximumOrder ?? options.maximumOrder ?? Number.MAX_SAFE_INTEGER);

    if (product && product.active === false) {
      return {
        productId: forecast.productId,
        forecastUnits: forecast.forecastUnits,
        stockUnits: stock,
        recommendedUnits: 0,
        status: 'inactive_product'
      };
    }

    if (![safetyStock, packSize, minimumOrder, maximumOrder].every(Number.isSafeInteger)
        || safetyStock < 0 || packSize < 1 || minimumOrder < 0 || maximumOrder < minimumOrder) {
      throw new TypeError(`Invalid procurement constraints for product "${forecast.productId}".`);
    }

    if (forecast.status !== 'forecast' || stock === null) {
      return {
        productId: forecast.productId,
        forecastUnits: forecast.forecastUnits,
        stockUnits: stock,
        recommendedUnits: null,
        status: stock === null ? 'stock_quantity_unavailable' : 'insufficient_history'
      };
    }

    const targetUnits = forecast.forecastUnits + safetyStock;
    if (!Number.isSafeInteger(forecast.forecastUnits) || forecast.forecastUnits < 0
        || !Number.isSafeInteger(targetUnits)) {
      return {
        productId: forecast.productId,
        forecastUnits: forecast.forecastUnits,
        stockUnits: stock,
        recommendedUnits: null,
        status: 'invalid_forecast'
      };
    }
    const need = Math.max(0, targetUnits - stock);
    const packed = need === 0 ? 0 : Math.ceil(need / packSize) * packSize;
    const minimumPacked = Math.ceil(minimumOrder / packSize) * packSize;
    const maximumPacked = Math.floor(maximumOrder / packSize) * packSize;
    if (minimumPacked > maximumPacked) {
      throw new TypeError(`Procurement minimum and maximum cannot fit the pack size for product "${forecast.productId}".`);
    }
    const recommendedUnits = need === 0 ? 0 : Math.min(maximumPacked, Math.max(minimumPacked, packed));
    return {
      productId: forecast.productId,
      forecastUnits: forecast.forecastUnits,
      stockUnits: stock,
      recommendedUnits,
      status: need === 0 ? 'stock_sufficient' : 'requires_administrator_approval'
    };
  });
}

module.exports = { recommendProcurement };
