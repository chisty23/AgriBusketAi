const test = require('node:test');
const assert = require('node:assert/strict');
const { forecastDemand } = require('../src/ai/forecasting');
const { recommendProcurement } = require('../src/ai/procurement');
const { analyzeInventory } = require('../src/ai/inventory');
const { recommendBasket } = require('../src/ai/recommendations');
const { groupDeliveriesByArea } = require('../src/ai/delivery');
const { localIntent, generateBusinessAnswer } = require('../src/ai/openrouter');
const { restockedProduct, stockAfterReceipt, stockRestorationUpdates } = require('../src/services/orderInventory');
const { failedDeliveryRetryUpdates } = require('../src/services/deliveryAccess');
const {
  aggregateOrderItems,
  calculateOrderItems,
  calculateOrderTotals,
  validOrderItems
} = require('../src/services/orders');

test('demand forecast excludes cancelled orders and refuses insufficient history', () => {
  const now = new Date('2026-11-29T00:00:00Z');
  const orders = [
    { status: 'Delivered', createdAt: new Date('2026-11-20T00:00:00Z'), items: [{ productId: 'rice', quantity: 3 }] },
    { status: 'Delivered', createdAt: new Date('2026-11-15T00:00:00Z'), items: [{ productId: 'rice', quantity: 2 }] },
    { status: 'Cancelled', createdAt: new Date('2026-11-14T00:00:00Z'), items: [{ productId: 'rice', quantity: 100 }] },
    { status: 'Dispatched', createdAt: new Date('2026-11-13T00:00:00Z'), items: [{ productId: 'rice', quantity: 80 }] },
    { status: 'Preparing', createdAt: new Date('2026-11-12T00:00:00Z'), items: [{ productId: 'rice', quantity: 70 }] }
  ];

  const result = forecastDemand(orders, ['rice', 'dal'], { weeks: 4, now });
  assert.deepEqual(result.map(item => item.forecastUnits), [2, null]);
  assert.equal(result[0].observedWeeks, 2);
  assert.equal(result[1].observedWeeks, 0);
  assert.equal(result[1].status, 'insufficient_history');
  assert.equal(forecastDemand([], ['rice'], { now })[0].status, 'insufficient_history');

  const overflow = forecastDemand([
    { status: 'Delivered', createdAt: new Date('2026-11-20T00:00:00Z'), items: [{ productId: 'rice', quantity: 1 }] },
    { status: 'Delivered', createdAt: new Date('2026-11-15T00:00:00Z'), items: [{ productId: 'rice', quantity: 1 }] },
    { status: 'Delivered', createdAt: new Date('2026-11-14T00:00:00Z'), items: [{ productId: 'rice', quantity: Number.MAX_SAFE_INTEGER }] }
  ], ['rice'], { weeks: 4, now });
  assert.equal(overflow[0].observedUnits, 2);
  assert.equal(overflow[0].observedWeeks, 2);
  assert.equal(overflow[0].forecastUnits, 1);
});

test('procurement requires known stock and rounds to procurement pack size', () => {
  const forecasts = [
    { productId: 'rice', forecastUnits: 8, status: 'forecast' },
    { productId: 'dal', forecastUnits: 8, status: 'forecast' }
  ];
  const products = [
    { id: 'rice', stockQuantity: 3 },
    { id: 'dal' }
  ];

  const result = recommendProcurement(forecasts, products, { safetyStock: 1, packSize: 5 });
  assert.equal(result[0].recommendedUnits, 10);
  assert.equal(result[0].status, 'requires_administrator_approval');
  const sufficient = recommendProcurement([
    { productId: 'salt', forecastUnits: 2, status: 'forecast' }
  ], [{ id: 'salt', stockQuantity: 10 }]);
  assert.equal(sufficient[0].recommendedUnits, 0);
  assert.equal(sufficient[0].status, 'stock_sufficient');
  assert.equal(result[1].recommendedUnits, null);
  assert.equal(recommendProcurement([
    { productId: 'oil', forecastUnits: 8, status: 'forecast' }
  ], [{ id: 'oil', stockQuantity: 0 }], { packSize: 5, maximumOrder: 8 })[0].recommendedUnits, 5);
  assert.equal(recommendProcurement([
    { productId: 'dal', forecastUnits: 1, status: 'forecast' }
  ], [{ id: 'dal', stockQuantity: 0 }], { packSize: 5, minimumOrder: 7 })[0].recommendedUnits, 10);
  assert.throws(() => recommendProcurement([
    { productId: 'rice', forecastUnits: 1, status: 'forecast' }
  ], [{ id: 'rice', stockQuantity: 0 }], { packSize: 5, minimumOrder: 6, maximumOrder: 8 }), /cannot fit the pack size/);
  const invalidStock = recommendProcurement([
    { productId: 'milk', forecastUnits: 4, status: 'forecast' }
  ], [{ id: 'milk', stockQuantity: 1.5 }]);
  assert.equal(invalidStock[0].recommendedUnits, null);
  assert.equal(invalidStock[0].status, 'stock_quantity_unavailable');
  assert.equal(recommendProcurement([
    { productId: 'rice', forecastUnits: 1, status: 'forecast' }
  ], [{ id: 'rice', stockQuantity: 3 }], { minimumOrder: 5 })[0].recommendedUnits, 0);
});

test('inventory flags zero stock and recognizes snake_case expiry fields', () => {
  const now = new Date('2026-11-29T00:00:00Z');
  const result = analyzeInventory([
    { id: 'empty-rice', stock: 'Unavailable', stockQuantity: 0 },
    { id: 'unknown', stock: 'Unverified' }
  ], [
    { id: 'lot-snake', productId: 'milk', expiry_date: '2026-11-30T00:00:00Z', quantity: 3 }
  ], { now });
  assert.deepEqual(result.lowStock, [{
    productId: 'empty-rice',
    productName: 'empty-rice',
    stock: 0,
    status: 'Out of stock'
  }]);
  assert.equal(result.spoilageDataAvailable, true);
  assert.equal(result.spoilageRisks.length, 1);
});

test('inventory and procurement ignore inactive products when suggesting replenishment', () => {
  const inventory = analyzeInventory([
    { id: 'inactive-rice', active: false, stockQuantity: 0 },
    { id: 'active-dal', active: true, stockQuantity: 0 }
  ], []);
  assert.deepEqual(inventory.lowStock.map(item => item.productId), ['active-dal']);
  const recommendations = recommendProcurement([
    { productId: 'inactive-rice', forecastUnits: 10, status: 'forecast' }
  ], [{ id: 'inactive-rice', active: false, stockQuantity: 0 }]);
  assert.equal(recommendations[0].recommendedUnits, 0);
  assert.equal(recommendations[0].status, 'inactive_product');
});

test('procurement unit constraints must be whole numbers', () => {
  assert.throws(() => recommendProcurement([
    { productId: 'rice', forecastUnits: 8, status: 'forecast' }
  ], [{ id: 'rice', stockQuantity: 2 }], { packSize: 2.5 }), /Invalid procurement constraints/);
});

test('procurement refuses unsafe forecast and safety-stock totals', () => {
  const result = recommendProcurement([
    { productId: 'rice', forecastUnits: Number.MAX_SAFE_INTEGER, status: 'forecast' },
    { productId: 'dal', forecastUnits: -1, status: 'forecast' }
  ], [
    { id: 'rice', stockQuantity: 0 },
    { id: 'dal', stockQuantity: 0 }
  ], { safetyStock: 1 });
  assert.deepEqual(result.map(item => item.status), ['invalid_forecast', 'invalid_forecast']);
  assert.deepEqual(result.map(item => item.recommendedUnits), [null, null]);
});

test('inventory reports spoilage only when expiry dates exist', () => {
  const now = new Date('2026-11-29T00:00:00Z');
  const products = [{ id: 'onion', stock: 'Low stock' }];
  const absentExpiry = analyzeInventory(products, [], { now });
  assert.equal(absentExpiry.spoilageDataAvailable, false);
  assert.deepEqual(absentExpiry.spoilageRisks, []);

  const knownExpiry = analyzeInventory(products, [
    { id: 'lot-1', productId: 'onion', expiryDate: '2026-12-01T00:00:00Z', quantity: 5 }
  ], { now });
  assert.equal(knownExpiry.spoilageRisks[0].risk, 'high');
  assert.equal(knownExpiry.stockLotCount, 1);
  assert.equal(knownExpiry.lotsMissingExpiry, 0);
  const partialExpiry = analyzeInventory(products, [
    { id: 'lot-1', productId: 'onion', expiryDate: '2026-12-01T00:00:00Z', quantity: 5 },
    { id: 'lot-2', productId: 'rice', quantity: 10 }
  ], { now });
  assert.equal(partialExpiry.spoilageDataAvailable, true);
  assert.equal(partialExpiry.lotsMissingExpiry, 1);
  const invalidExpiry = analyzeInventory(products, [
    { id: 'lot-invalid', productId: 'rice', expiryDate: 'not-a-date', quantity: 2 }
  ], { now });
  assert.equal(invalidExpiry.spoilageDataAvailable, false);
  assert.equal(invalidExpiry.lotsMissingExpiry, 1);
});

test('basket recommendations stay within budget and delivery grouping uses area only', () => {
  const pendingOnly = recommendBasket([
    { id: 'rice', price: 100, stockQuantity: 5 },
    { id: 'dal', price: 50, stockQuantity: 5 }
  ], [
    { status: 'Preparing', items: [{ productId: 'dal', quantity: 10 }] },
    { status: 'Cancelled', items: [{ productId: 'rice', quantity: 10 }] }
  ], 100, []);
  assert.equal(pendingOnly.basis, 'catalogue_order');
  assert.deepEqual(pendingOnly.items.map(item => item.productId), ['dal']);
  const deliveredHistory = recommendBasket([
    { id: 'rice', price: 100, stockQuantity: 5 },
    { id: 'dal', price: 50, stockQuantity: 5 }
  ], [
    { status: 'Delivered', items: [{ productId: 'rice', quantity: 2 }] }
  ], 100, []);
  assert.equal(deliveredHistory.basis, 'purchase_history');
  assert.deepEqual(deliveredHistory.items.map(item => item.productId), ['rice']);
  const malformedHistory = recommendBasket([
    { id: 'rice', price: 100, stockQuantity: 5 },
    { id: 'dal', price: 50, stockQuantity: 5 }
  ], [{
    status: 'Delivered',
    items: [
      { productId: ' rice ', quantity: 2 },
      { productId: 'dal', quantity: '500' },
      { productId: 'dal', quantity: 1.5 },
      { productId: 'dal', quantity: -4 },
      { productId: 'dal', quantity: Number.MAX_SAFE_INTEGER },
      { productId: 'dal', quantity: 1 }
    ]
  }], 100, []);
  assert.equal(malformedHistory.basis, 'purchase_history');
  assert.deepEqual(malformedHistory.items.map(item => item.productId), ['rice']);

  const result = recommendBasket([
    { id: 'rice', price: 420, stockQuantity: 2 },
    { id: 'oil', price: 328, stock: 'Unavailable', stockQuantity: 10 },
    { id: 'salt', price: 40 }
  ], [], 500, ['rice']);
  assert.equal(result.total, 420);
  assert.ok(result.total <= 500);
  assert.deepEqual(result.items.map(item => item.productId), ['rice']);
  assert.deepEqual(groupDeliveriesByArea([
    { id: 'd1', clusterArea: 'Mirpur 10', status: 'Queued' },
    { id: 'd2', clusterArea: 'Mirpur 10', status: 'Dispatched' },
    { id: 'd3', clusterArea: 'Mirpur 11', status: 'Queued' },
    { id: 'd4', clusterArea: 'Mirpur 10', status: 'Delivered' },
    { id: 'd5', status: 'Queued' }
  ]), [
    { area: 'Area not set', deliveryIds: ['d5'] },
    { area: 'Mirpur 10', deliveryIds: ['d1', 'd2'] },
    { area: 'Mirpur 11', deliveryIds: ['d3'] }
  ]);
});

test('standalone greetings are recognized separately from business questions', () => {
  const { isSimpleGreeting } = require('../src/ai/openrouter');
  for (const greeting of ['hi', 'Hello!', 'hey there', 'good morning', 'হ্যালো', 'আসসালামু আলাইকুম']) {
    assert.equal(isSimpleGreeting(greeting), true, greeting);
  }
  for (const question of ['hi, how much were sales?', 'hello what is the stock?', 'show me sales']) {
    assert.equal(isSimpleGreeting(question), false, question);
  }
});

test('assistant local intent classifier recognizes Bangla and English topics', () => {
  assert.equal(localIntent('এই সপ্তাহে কত টাকার পণ্য বিক্রি হয়েছে?'), 'sales_summary');
  assert.equal(localIntent('Which products have high demand?'), 'top_products');
  assert.equal(localIntent('What is the demand forecast for rice?'), 'demand_forecast');
  assert.equal(localIntent('আগামী সপ্তাহে কত কেজি আলু কিনতে হবে?'), 'procurement');
});

test('intent classification uses the latest message and keeps earlier turns as context', async () => {
  const { classifyBusinessQuestion } = require('../src/ai/openrouter');
  assert.equal(await classifyBusinessQuestion('2+3=?', { history: [
    { role: 'user', content: 'এই সপ্তাহে কত বিক্রি?' },
    { role: 'assistant', content: 'গত ৭ দিনে বিক্রির তথ্য...' }
  ] }), 'unknown');

  const originalFetch = global.fetch;
  let messages;
  global.fetch = async (_url, options) => {
    messages = JSON.parse(options.body).messages;
    return { ok: true, json: async () => ({ choices: [{ message: { content: '{"intent":"unknown"}' } }] }) };
  };
  try {
    const intent = await classifyBusinessQuestion('2+3=?', {
      apiKey: 'test-key',
      models: ['test/model'],
      history: [
        { role: 'user', content: 'এই সপ্তাহে কত বিক্রি?' },
        { role: 'assistant', content: 'গত ৭ দিনে বিক্রির তথ্য...' }
      ]
    });
    assert.equal(intent, 'unknown');
    assert.equal(messages.at(-1).content, '2+3=?');
    assert.equal(messages[1].content, 'এই সপ্তাহে কত বিক্রি?');
  } finally {
    global.fetch = originalFetch;
  }
});

test('stock restocking requires reliable counts and does not reactivate removed products', () => {
  assert.deepEqual(restockedProduct({ stockQuantity: 0 }, 3), {
    stockQuantity: 3,
    stock: 'In stock'
  });
  assert.deepEqual(restockedProduct({ stockQuantity: 2, active: false }, 1), {
    stockQuantity: 3
  });
  assert.equal(restockedProduct({ stock: 'In stock' }, 3), null);
  assert.equal(restockedProduct({ stockQuantity: Number.MAX_SAFE_INTEGER }, 1), null);
});

test('orders use catalogue prices, enforce aggregate quantities, and calculate totals', () => {
  const request = [
    { productId: 'rice', quantity: 2, price: 0.01 },
    { productId: 'rice', quantity: 1, price: 0.01 }
  ];
  assert.equal(validOrderItems(request), true);
  const quantities = aggregateOrderItems(request);
  const items = calculateOrderItems(quantities, new Map([
    ['rice', { name: 'Rice', detail: '5 kg', price: 420.25, stockQuantity: 3 }]
  ]));
  assert.deepEqual(items.map(item => [item.quantity, item.unitPrice, item.totalPrice]), [[3, 420.25, 1260.75]]);
  assert.deepEqual(calculateOrderTotals(items), {
    subtotal: 1260.75,
    deliveryFee: 40,
    totalAmount: 1300.75
  });
  assert.throws(() => aggregateOrderItems([
    { id: 'rice', quantity: 60 },
    { id: 'rice', quantity: 41 }
  ]), /Combined quantity/);
  assert.throws(() => calculateOrderItems(quantities, new Map([
    ['rice', { name: 'Rice', price: 420.25, stockQuantity: 2 }]
  ])), { status: 409 });
});


test('inventory marks already expired stock lots as expired risk', () => {
  const now = new Date('2026-11-29T00:00:00Z');
  const result = analyzeInventory([], [
    { id: 'expired-lot', productId: 'milk', expiryDate: '2026-11-27T00:00:00Z', quantity: 4 }
  ], { now });
  assert.equal(result.spoilageRisks.length, 1);
  assert.equal(result.spoilageRisks[0].risk, 'expired');
  assert.equal(result.spoilageRisks[0].daysUntilExpiry, -2);
});

test('basket recommendations never suggest more than recorded stock', () => {
  const result = recommendBasket([
    { id: 'rice', price: 100, stockQuantity: 2 },
    { id: 'dal', price: 50, stockQuantity: 0 },
    { id: 'oil', price: 75, stockQuantity: 3, active: false }
  ], [], 1000);
  assert.deepEqual(result.items, [
    { productId: 'rice', quantity: 2, unitPrice: 100 }
  ]);
  assert.equal(result.total, 200);
  assert.ok(result.total <= 1000);
  const invalidStock = recommendBasket([
    { id: 'fractional', price: 10, stockQuantity: 0.5 },
    { id: 'negative', price: 10, stockQuantity: -2 },
    { id: 'unknown', price: 10 }
  ], [], 100);
  assert.deepEqual(invalidStock.items, []);
});

test('inventory reads Firestore Timestamp expiry values', () => {
  const now = new Date('2026-11-29T12:00:00Z');
  const result = analyzeInventory([], [
    { id: 'timestamp-lot', productId: 'milk', expiryDate: { toDate: () => new Date('2026-11-30T12:00:00Z') }, quantity: 2 }
  ], { now });
  assert.equal(result.spoilageRisks.length, 1);
  assert.equal(result.spoilageRisks[0].risk, 'high');
});

test('inventory marks lots that expired earlier today as expired', () => {
  const now = new Date('2026-11-29T12:00:00Z');
  const result = analyzeInventory([], [
    { id: 'recently-expired-lot', productId: 'milk', expiryDate: '2026-11-29T10:00:00Z', quantity: 2 }
  ], { now });
  assert.equal(result.spoilageRisks.length, 1);
  assert.equal(result.spoilageRisks[0].risk, 'expired');
});


test('stock receipts require a verified opening count and safe resulting total', () => {
  assert.equal(stockAfterReceipt(10, 5), 15);
  assert.equal(stockAfterReceipt(undefined, 5), null);
  assert.equal(stockAfterReceipt(-1, 5), null);
  assert.equal(stockAfterReceipt(10, -1), null);
  assert.equal(stockAfterReceipt(Number.MAX_SAFE_INTEGER, 1), null);
});


test('cancellation prepares all stock restorations before any writes', () => {
  const products = new Map([['rice', { stockQuantity: 5, active: true }]]);
  assert.deepEqual(
    stockRestorationUpdates([{ productId: 'rice', quantity: 2 }], products, true),
    [{ productId: 'rice', update: { stockQuantity: 7, stock: 'In stock' } }]
  );
  assert.equal(stockRestorationUpdates([{ productId: 'rice', quantity: 2 }], new Map(), true), null);
  assert.equal(
    stockRestorationUpdates([{ productId: 'rice', quantity: 2 }], new Map([['rice', { stockQuantity: -1 }]]), true),
    null
  );
  assert.deepEqual(stockRestorationUpdates([{ productId: 'rice', quantity: 2 }], new Map(), false), []);
});


test('failed delivery retry requeues only a matching failed order and delivery', () => {
  const delivery = { id: 'order-1', orderId: 'order-1', status: 'Failed', assignedCourierUid: 'courier-1' };
  const order = { id: 'order-1', status: 'Failed' };
  assert.deepEqual(failedDeliveryRetryUpdates(delivery, order), {
    delivery: {
      status: 'Queued',
      assignedCourierUid: null,
      assignedCourierName: null,
      assignedAt: null
    },
    order: { status: 'Preparing' }
  });
  assert.equal(failedDeliveryRetryUpdates({ ...delivery, status: 'Delivered' }, order), null);
  assert.equal(failedDeliveryRetryUpdates(delivery, { ...order, status: 'Dispatched' }), null);
  assert.equal(failedDeliveryRetryUpdates(delivery, { ...order, id: 'different-order' }), null);
});


test('demand forecast ignores malformed quantities and trims product identifiers', () => {
  const now = new Date('2026-11-29T00:00:00Z');
  const orders = [
    { status: 'Delivered', createdAt: now, items: [
      { productId: ' rice ', quantity: 2 },
      { productId: 'rice', quantity: 3 },
      { productId: 'rice', quantity: '100' },
      { productId: 'rice', quantity: 1.5 },
      { productId: 'rice', quantity: -2 }
    ] },
    { status: 'Delivered', createdAt: now, items: [{ productId: 'rice', quantity: 1 }] }
  ];
  const result = forecastDemand(orders, ['rice'], { weeks: 2, now });
  assert.equal(result[0].observedUnits, 6);
  assert.equal(result[0].forecastUnits, null);
  assert.equal(result[0].observedWeeks, 1);
});

test('demand forecast safely ignores invalid Firestore Timestamp dates', () => {
  const now = new Date('2026-11-29T00:00:00Z');
  const result = forecastDemand([
    { status: 'Delivered', createdAt: { toDate: () => new Date('invalid') }, items: [{ productId: 'rice', quantity: 2 }] }
  ], ['rice'], { weeks: 2, now });
  assert.equal(result[0].observedUnits, 0);
  assert.equal(result[0].status, 'insufficient_history');
});

test('OpenRouter assistant generates a natural answer grounded in supplied business data', async () => {
  const originalFetch = global.fetch;
  let requestBody;
  let authorization;
  global.fetch = async (url, options) => {
    requestBody = JSON.parse(options.body);
    authorization = options.headers.Authorization;
    return { ok: true, json: async () => ({ choices: [{ message: { content: 'Rice stock is 80 units in the demo catalogue. Please verify the physical count before using it for real orders.' } }] }) };
  };
  try {
    const answer = await generateBusinessAnswer('How much rice is available?', 'inventory_risks', { products: [{ id: 'rice', stockQuantity: 80, demoData: true }] }, {
      apiKey: 'test-key', models: ['openai/gpt-4o-mini']
    });
    assert.match(answer, /80 units/);
    assert.equal(authorization, 'Bearer test-key');
    assert.equal(requestBody.messages[0].role, 'system');
    assert.match(requestBody.messages[0].content, /Never invent missing values/);
    assert.match(requestBody.messages[1].content, /How much rice is available/);
  } finally {
    global.fetch = originalFetch;
  }
});

test('OpenRouter answer generation safely falls back when no key is configured', async () => {
  assert.equal(await generateBusinessAnswer('hello', 'unknown', null, { models: ['openai/gpt-4o-mini'] }), null);
});

test('small talk replies naturally in English, Bangla, and Banglish', () => {
  const { smallTalkReply } = require('../src/ai/openrouter');
  assert.match(smallTalkReply('How are you?').answer, /doing well/i);
  assert.match(smallTalkReply('what about you').answer, /AgriBasket AI/);
  assert.match(smallTalkReply('তোমার কি খবর').answer, /আমি ভালো আছি/);
  assert.match(smallTalkReply('তমার কি খবর').answer, /আমি ভালো আছি/);
  assert.match(smallTalkReply('tumar ki khobor').answer, /Ami bhalo achi/);
  assert.match(smallTalkReply('ধন্যবাদ').answer, /আপনাকেও ধন্যবাদ/);
  assert.match(smallTalkReply('Who are you?').answer, /AgriBasket AI/);
});

test('small talk matching does not swallow business questions', () => {
  const { smallTalkReply } = require('../src/ai/openrouter');
  for (const question of [
    'How are sales?',
    'What about your sales?',
    'তোমার কি খবর, চালের মজুত কত?',
    'what is the stock of rice?'
  ]) {
    assert.equal(smallTalkReply(question), null, question);
  }
});


test('conversational assistant uses the full recent dialogue without injecting business facts', async () => {
  const { generateConversationalAnswer } = require('../src/ai/openrouter');
  const originalFetch = global.fetch;
  let requestBody;
  global.fetch = async (_url, options) => {
    requestBody = JSON.parse(options.body);
    return {
      ok: true,
      json: async () => ({ choices: [{ message: { content: 'That sounds like a difficult day. Want to tell me what happened?' } }] })
    };
  };
  try {
    const answer = await generateConversationalAnswer('I had a bad day.', {
      apiKey: 'test-key',
      models: ['test/model'],
      history: [
        { role: 'user', content: 'How are you?' },
        { role: 'assistant', content: "I'm doing well, thanks." }
      ]
    });
    assert.match(answer, /difficult day/i);
    assert.equal(requestBody.messages[1].content, 'How are you?');
    assert.equal(requestBody.messages[2].content, "I'm doing well, thanks.");
    assert.equal(requestBody.messages[3].content, 'I had a bad day.');
    assert.equal(requestBody.messages.some(message => String(message.content).includes('Current verified business context')), false);
    assert.match(requestBody.messages[0].content, /Talk naturally/);
  } finally {
    global.fetch = originalFetch;
  }
});

test('conversational assistant matches Bangla and Banglish language', async () => {
  const { generateConversationalAnswer } = require('../src/ai/openrouter');
  const originalFetch = global.fetch;
  const prompts = [];
  global.fetch = async (_url, options) => {
    prompts.push(JSON.parse(options.body).messages[0].content);
    return { ok: true, json: async () => ({ choices: [{ message: { content: 'ঠিক আছে, বলুন।' } }] }) };
  };
  try {
    await generateConversationalAnswer('আজ মন খারাপ', { apiKey: 'test', models: ['test/model'] });
    await generateConversationalAnswer('amar mon kharap', { apiKey: 'test', models: ['test/model'] });
    assert.match(prompts[0], /Bangla using Bangla script/);
    assert.match(prompts[1], /Banglish using Romanized Bangla/);
  } finally {
    global.fetch = originalFetch;
  }
});


test('provider configuration keeps Groq first and OpenRouter as fallback', () => {
  const { configuredProviderModels } = require('../src/ai/openrouter');
  const providers = configuredProviderModels({
    providers: [
      { name: 'Groq', apiKey: 'groq-test', baseUrl: 'https://api.groq.com/openai/v1', models: ['openai/gpt-oss-20b'] },
      { name: 'OpenRouter', apiKey: 'router-test', baseUrl: 'https://openrouter.ai/api/v1', models: ['openrouter/free'] }
    ]
  });
  assert.deepEqual(providers.map(provider => provider.name), ['Groq', 'OpenRouter']);
  assert.equal(providers[0].model, 'openai/gpt-oss-20b');
  assert.equal(providers[1].model, 'openrouter/free');
});

test('conversation requests use the configured Groq-compatible endpoint and model', async () => {
  const { generateConversationalAnswer } = require('../src/ai/openrouter');
  const originalFetch = global.fetch;
  let requestUrl = '';
  let requestBody;
  let authorization = '';
  global.fetch = async (url, options) => {
    requestUrl = url;
    requestBody = JSON.parse(options.body);
    authorization = options.headers.Authorization;
    return { ok: true, json: async () => ({ choices: [{ message: { content: 'Hello from Groq.' } }] }) };
  };
  try {
    const answer = await generateConversationalAnswer('Hello', {
      providers: [{
        name: 'Groq',
        apiKey: 'test-groq-key',
        baseUrl: 'https://api.groq.com/openai/v1',
        models: ['openai/gpt-oss-20b']
      }]
    });
    assert.equal(answer, 'Hello from Groq.');
    assert.equal(requestUrl, 'https://api.groq.com/openai/v1/chat/completions');
    assert.equal(requestBody.model, 'openai/gpt-oss-20b');
    assert.equal(authorization, 'Bearer test-groq-key');
  } finally {
    global.fetch = originalFetch;
  }
});

test('conversation fallback does not redirect users to the business menu', () => {
  const { conversationFallback } = require('../src/ai/openrouter');
  assert.match(conversationFallback('I had a bad day'), /conversation service/i);
  assert.match(conversationFallback('আজ মন খারাপ'), /কথোপকথনের সেবা/);
});

test('local conversation fallback handles simple Bangla chat and arithmetic during provider outage', () => {
  const { localConversationalFallback } = require('../src/ai/openrouter');
  assert.equal(localConversationalFallback('2+3=?'), '5');
  assert.equal(localConversationalFallback('কিরে'), 'এই তো, আছি! বলো, কী খবর?');
  assert.equal(localConversationalFallback('kire'), 'Ei to, achi! Bolo, ki khobor?');
  assert.equal(localConversationalFallback('ki obostha'), 'Bhalo achi! Tomar ki khobor?');
  assert.equal(localConversationalFallback('ki obosta'), 'Bhalo achi! Tomar ki khobor?');
  assert.match(localConversationalFallback('তোমার কি খবর'), /আমি ভালো আছি/);
  assert.equal(localConversationalFallback('What is the capital of Japan?'), null);
});
