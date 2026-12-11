const express = require('express');
const cors = require('cors');
const path = require('path');
const { createHash, randomUUID } = require('crypto');
const { auth, db, projectId } = require('./src/firebase');
const { uploadProductImage } = require('./src/services/cloudinary');
const { collections, FieldValue, Timestamp, listDocuments, listOrdersForUser, listOrdersSince } = require('./src/repositories/firestore');
const { refresh, signIn, signUp } = require('./src/services/firebaseIdentity');
const { restockedProduct, stockAfterReceipt, stockRestorationUpdates } = require('./src/services/orderInventory');
const { isActiveCourierProfile, validateDeliveryAssignment, validateDeliveryCompletion, deliveryOutcomeNote, failedDeliveryRetryUpdates } = require('./src/services/deliveryAccess');
const { resolveProductStockUpdate } = require('./src/services/productStock');
const { canDeleteAccount } = require('./src/services/accountDeletion');
const { fulfilledProductUnits, periodSales } = require('./src/services/sales');
const { isAuthorizedProfile } = require('./src/services/profileAccess');
const {
  aggregateOrderItems,
  calculateOrderItems,
  calculateOrderTotals,
  validOrderItems
} = require('./src/services/orders');
const { forecastDemand } = require('./src/ai/forecasting');
const { recommendProcurement } = require('./src/ai/procurement');
const { analyzeInventory } = require('./src/ai/inventory');
const { recommendBasket } = require('./src/ai/recommendations');
const { groupDeliveriesByArea } = require('./src/ai/delivery');
const { classifyBusinessQuestion, generateBusinessAnswer, generateConversationalAnswer, conversationFallback, localConversationalFallback, isSimpleGreeting } = require('./src/ai/openrouter');

const app = express();
const port = Number(process.env.PORT) || 3000;
const allowedOrigins = new Set((process.env.CORS_ORIGINS || 'http://localhost:3000,http://127.0.0.1:3000')
  .split(',').map(origin => origin.trim()).filter(Boolean));
const allowedDeliveryAreas = new Set(['Mirpur 10', 'Mirpur 11', 'Dhanmondi', 'Gulshan', 'Uttara']);
const allowedSubscriptionPlans = new Set(['Family Essentials Pantry Box', 'Student Quick-Prep Box', 'Premium Organic Grain Box', 'Bulk Monthly Staples Box']);

const statusTransitions = {
  Received: new Set(['Confirmed', 'Cancelled']),
  Confirmed: new Set(['Preparing', 'Cancelled']),
  Preparing: new Set(['Dispatched', 'Cancelled']),
  // Only the assigned courier can confirm a delivery outcome.
  Dispatched: new Set(),
  Delivered: new Set(),
  Failed: new Set(['Cancelled']),
  Cancelled: new Set()
};
const assistantRateLimit = new Map();

app.set('trust proxy', 1);
app.use((req, res, next) => {
  res.set('X-Content-Type-Options', 'nosniff');
  res.set('X-Frame-Options', 'DENY');
  res.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  if (req.path.startsWith('/api/')) res.set('Cache-Control', 'no-store');
  if (req.secure) res.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  next();
});
app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedOrigins.has(origin)) return callback(null, true);
    return callback(null, false);
  }
}));
app.use(express.json({ limit: '7mb' }));
app.use(express.static(path.join(__dirname, 'public')));

async function storeProductImage(dataUrl) {
  return uploadProductImage(dataUrl);
}

function clean(value) {
  if (value instanceof Timestamp || (value && typeof value.toDate === 'function')) {
    return value.toDate().toISOString();
  }
  if (value instanceof Date) return value.toISOString();
  if (Array.isArray(value)) return value.map(clean);
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, clean(item)]));
  }
  return value;
}

function fail(res, status, message) {
  return res.status(status).json({ success: false, message });
}

function asyncRoute(handler) {
  return (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);
}

const requestBuckets = new Map();

function rateLimit({ limit, windowMs, message }) {
  return (req, res, next) => {
    const now = Date.now();
    const key = `${req.ip || 'unknown'}:${req.baseUrl}${req.path}`;
    let bucket = requestBuckets.get(key);
    if (!bucket || now >= bucket.resetAt) {
      bucket = { count: 0, resetAt: now + windowMs };
      requestBuckets.set(key, bucket);
    }
    if (bucket.count >= limit) {
      res.set('Retry-After', String(Math.max(1, Math.ceil((bucket.resetAt - now) / 1000))));
      return fail(res, 429, message);
    }
    bucket.count += 1;
    if (requestBuckets.size > 10000) {
      for (const [entryKey, entry] of requestBuckets) {
        if (now >= entry.resetAt) requestBuckets.delete(entryKey);
      }
    }
    return next();
  };
}

function validEmail(value) {
  return typeof value === 'string' && value.length <= 254
    && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

function requireAuth(req, res, next) {
  const header = req.get('authorization') || '';
  const match = header.match(/^Bearer ([^\s]+)$/);
  if (!match) return fail(res, 401, 'Authentication is required.');

  auth.verifyIdToken(match[1], true).then(decoded => {
    getUserProfile(decoded.uid).then(profile => {
      if (!profile) return fail(res, 403, 'Account profile is not configured. Contact an administrator.');
      if (!isAuthorizedProfile(profile, decoded.role)) {
        return fail(res, 403, 'This account is inactive or its assigned role has changed. Sign in again or contact an administrator.');
      }
      req.auth = decoded;
      const tokenRole = String(decoded.role || 'customer').toLowerCase();
      req.role = ['operations', 'delivery'].includes(tokenRole) ? tokenRole : 'customer';
      next();
    }).catch(next);
  }).catch(() => fail(res, 401, 'Authentication token is invalid or expired.'));
}

function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.auth) return fail(res, 401, 'Authentication is required.');
    if (!roles.includes(req.role)) return fail(res, 403, 'You are not allowed to perform this action.');
    next();
  };
}

async function getUserProfile(uid) {
  const snapshot = await db.collection(collections.users).doc(uid).get();
  return snapshot.exists ? { id: uid, ...snapshot.data() } : null;
}

async function getProducts() {
  return listDocuments(collections.products, ref => ref.orderBy('name').limit(500));
}

function validProduct(input) {
  return input && typeof input === 'object'
    && typeof input.name === 'string' && input.name.trim().length > 0 && input.name.trim().length <= 100
    && typeof input.category === 'string' && input.category.trim().length > 0 && input.category.trim().length <= 60
    && typeof input.detail === 'string' && input.detail.trim().length <= 160
    && Number.isFinite(Number(input.price)) && Number(input.price) > 0 && Number(input.price) <= 10000000
    && Number.isSafeInteger(input.stockQuantity) && input.stockQuantity >= 0;
}

function safeUser(uid, profile) {
  if (!profile) return null;
  const { password, ...user } = profile;
  return { ...clean(user), id: uid };
}

function publicProduct(product) {
  const allowedFields = ['id', 'name', 'category', 'detail', 'price', 'stock', 'stockQuantity', 'active', 'emoji', 'image_url', 'demoData', 'stockSource', 'qualityStatus', 'qualityNote', 'reorderPoint'];
  return Object.fromEntries(allowedFields
    .filter(field => product[field] !== undefined)
    .map(field => [field, clean(product[field])]));
}

function requireAssistantLimit(req, res, next) {
  const now = Date.now();
  const key = req.ip || 'unknown';
  const bucket = assistantRateLimit.get(key);
  if (!bucket || now - bucket.start >= 60000) {
    assistantRateLimit.set(key, { start: now, count: 1 });
    if (assistantRateLimit.size > 10000) {
      for (const [ip, entry] of assistantRateLimit) {
        if (now - entry.start >= 60000) assistantRateLimit.delete(ip);
      }
    }
    return next();
  }
  if (bucket.count >= 20) return fail(res, 429, 'AI assistant request limit reached. Try again in one minute.');
  bucket.count += 1;
  next();
}

async function buildForecast(weeks) {
  const products = await getProducts();
  const orders = await listOrdersSince(new Date(Date.now() - weeks * 7 * 86400000));
  return forecastDemand(orders, products.map(product => product.id), { weeks });
}

async function inventoryReport() {
  const [products, lots] = await Promise.all([
    getProducts(),
    listDocuments(collections.stockLots, ref => ref.limit(1000))
  ]);
  return analyzeInventory(products, lots);
}

async function assistantFacts(intent) {
  if (intent === 'sales_summary') {
    const orders = await listOrdersSince(new Date(Date.now() - 7 * 86400000));
    return { intent, data: periodSales(orders, 7) };
  }
  if (intent === 'top_products') {
    const orders = await listOrdersSince(new Date(Date.now() - 28 * 86400000));
    return { intent, data: fulfilledProductUnits(orders).slice(0, 10) };
  }
  if (intent === 'demand_forecast' || intent === 'procurement') {
    const [forecasts, products] = await Promise.all([buildForecast(4), getProducts()]);
    return {
      intent,
      data: intent === 'procurement'
        ? recommendProcurement(forecasts, products)
        : forecasts
    };
  }
  if (intent === 'inventory_risks') return { intent, data: await inventoryReport() };
  if (intent === 'delivery_groups') {
    const deliveries = await listDocuments(collections.deliveries, ref => ref.limit(1000));
    return { intent, data: groupDeliveriesByArea(deliveries) };
  }
  return { intent: 'unknown', data: null };
}

function assistantAnswer(intent, data, bangla) {
  if (intent === 'sales_summary') {
    if (!data.orders) return bangla ? 'গত ৭ দিনে সম্পন্ন বিক্রির কোনো অর্ডার পাওয়া যায়নি।' : 'No completed sales orders were found in the last 7 days.';
    return bangla
      ? `গত ৭ দিনে ${data.orders}টি অর্ডার সম্পন্ন হয়েছে; মোট বিক্রি ৳${data.revenue.toLocaleString('en-BD')}।`
      : `${data.orders} orders were delivered in the last 7 days, totaling Tk ${data.revenue.toLocaleString('en-BD')}.`;
  }
  if (intent === 'top_products') {
    if (!data.length) return bangla ? 'সম্পন্ন অর্ডারে পণ্যের বিক্রির তথ্য পাওয়া যায়নি।' : 'No fulfilled product sales are available for this period.';
    const top = data.slice(0, 3).map(item => `${item.productId}: ${item.units}`);
    return bangla ? `সম্পন্ন অর্ডারে শীর্ষ পণ্য (ইউনিট): ${top.join(', ')}।` : `Top products in fulfilled orders (units): ${top.join(', ')}.`;
  }
  if (intent === 'demand_forecast') {
    const available = data.filter(item => item.status === 'forecast');
    if (!available.length) return bangla ? 'পূর্বাভাসের জন্য পর্যাপ্ত অর্ডার ইতিহাস নেই।' : 'There is not enough order history to produce a demand forecast.';
    return bangla
      ? `৪ সপ্তাহের ইতিহাসের ভিত্তিতে সাপ্তাহিক ইউনিট পূর্বাভাস: ${available.map(item => `${item.productId} ${item.forecastUnits}`).join(', ')}।`
      : `Forecast units per week from the available 4-week order history: ${available.map(item => `${item.productId} ${item.forecastUnits}`).join(', ')}.`;
  }
  if (intent === 'procurement') {
    const required = data.filter(item => item.status === 'requires_administrator_approval' && item.recommendedUnits > 0);
    if (required.length) {
      return bangla
        ? `প্রশাসকের অনুমোদন প্রয়োজন—প্রস্তাবিত ক্রয়: ${required.map(item => `${item.productId} ${item.recommendedUnits}`).join(', ')} ইউনিট।`
        : `Administrator approval required. Suggested purchase quantities: ${required.map(item => `${item.productId} ${item.recommendedUnits}`).join(', ')} units.`;
    }
    const insufficient = data.some(item => ['insufficient_history', 'stock_quantity_unavailable'].includes(item.status));
    if (insufficient) return bangla ? 'চাহিদার ইতিহাস বা নির্ভরযোগ্য মজুতের পরিমাণ অনুপস্থিত; কেনার পরিমাণ গণনা করা যায়নি।' : 'Purchase quantities cannot be calculated for some products because demand history or numeric stock is unavailable.';
    return bangla ? 'বর্তমান পূর্বাভাস ও রেকর্ড করা মজুত অনুযায়ী এখন কোনো ক্রয়ের প্রয়োজন নেই।' : 'No purchase is currently recommended from the available forecast and recorded stock.';
  }
  if (intent === 'inventory_risks') {
    const risks = data.spoilageRisks;
    if (!data.spoilageDataAvailable) {
      const missing = data.lotsMissingExpiry || 0;
      return bangla
        ? (missing ? `${missing}টি ব্যাচের মেয়াদের তারিখ নেই; পচনঝুঁকি নির্ধারণ করা সম্ভব নয়।` : 'মজুতের মেয়াদ/ব্যাচের তথ্য নেই; পচনঝুঁকি নির্ধারণ করা সম্ভব নয়।')
        : (missing ? `${missing} stock lots have no expiry date, so spoilage risk cannot be estimated.` : 'Expiry or lot data is unavailable, so spoilage risk cannot be estimated.');
    }
    const coverageNote = data.lotsMissingExpiry
      ? (bangla ? ` ${data.lotsMissingExpiry}টি ব্যাচের মেয়াদের তথ্য নেই; হিসাবটি অসম্পূর্ণ।` : ` ${data.lotsMissingExpiry} lots have no expiry date; this estimate is incomplete.`)
      : '';
    if (!risks.length) return (bangla ? 'রেকর্ড করা মেয়াদ অনুযায়ী ১৪ দিনের মধ্যে ঝুঁকিপূর্ণ কোনো ব্যাচ নেই।' : 'No recorded stock lots expire within the next 14 days.') + coverageNote;
    return bangla
      ? `মেয়াদের ভিত্তিতে ঝুঁকিপূর্ণ ব্যাচ: ${risks.map(item => `${item.productId} (${item.daysUntilExpiry} দিন)`).join(', ')}।` + coverageNote
      : `Lots with recorded expiry risk: ${risks.map(item => `${item.productId} (${item.daysUntilExpiry} days)`).join(', ')}.` + coverageNote;
  }
  if (intent === 'delivery_groups') {
    return data.length
      ? `${bangla ? 'এলাকাভিত্তিক ডেলিভারি গ্রুপ' : 'Delivery groups by area'}: ${data.map(group => `${group.area} (${group.deliveryIds.length})`).join(', ')}. ${bangla ? 'ঠিকানা/দূরত্বের তথ্য ছাড়া রুটের ক্রম নির্ধারণ করা হয়নি।' : 'Route order is not optimized because coordinates and road distances are unavailable.'}`
      : bangla ? 'ডেলিভারির তথ্য পাওয়া যায়নি।' : 'No delivery records are available.';
  }
  return bangla
    ? 'আমি বিক্রি, পণ্যের চাহিদা, ক্রয়, মজুতঝুঁকি বা ডেলিভারি সম্পর্কে প্রশ্নের উত্তর দিতে পারি।'
    : 'Ask about sales, product demand, procurement, inventory risk, or delivery groups.';
}

app.get('/healthz', (req, res) => {
  return res.status(200).json({ success: true, service: 'agribasket-api' });
});

app.get('/api/health', asyncRoute(async (req, res) => {
  try {
    await db.collection(collections.products).limit(1).get();
    return res.json({ success: true, service: 'agribasket-api', database: 'firestore', projectId });
  } catch (error) {
    console.error('Firestore health check failed:', error.code || error.name);
    return fail(res, 503, 'Firestore is unavailable.');
  }
}));

app.post('/api/login', rateLimit({
  limit: 10,
  windowMs: 15 * 60 * 1000,
  message: 'Too many login attempts. Wait 15 minutes and try again.'
}), asyncRoute(async (req, res) => {
  const { email, password } = req.body || {};
  if (!validEmail(email) || typeof password !== 'string' || password.length === 0 || password.length > 128) {
    return fail(res, 400, 'A valid email and password are required.');
  }
  const identity = await signIn(email.trim(), password);
  const profile = await getUserProfile(identity.localId);
  if (!profile) return fail(res, 403, 'Account profile is not configured. Contact an administrator.');
  if (profile.status && String(profile.status).toLowerCase() !== 'active') return fail(res, 403, 'This account is not active. Contact support.');
  return res.json({
    success: true,
    user: safeUser(identity.localId, profile),
    idToken: identity.idToken,
    refreshToken: identity.refreshToken
  });
}));

app.post('/api/auth/refresh', rateLimit({
  limit: 20,
  windowMs: 60 * 1000,
  message: 'Too many token refresh requests. Try again in one minute.'
}), asyncRoute(async (req, res) => {
  const token = req.body && req.body.refreshToken;
  if (typeof token !== 'string' || !token) return fail(res, 400, 'A Firebase refresh token is required.');
  const identity = await refresh(token);
  return res.json({ success: true, idToken: identity.idToken, refreshToken: identity.refreshToken, uid: identity.uid });
}));

app.post('/api/profile', rateLimit({
  limit: 5,
  windowMs: 60 * 60 * 1000,
  message: 'Too many registration attempts. Try again later.'
}), asyncRoute(async (req, res) => {
  const input = req.body || {};
  if (!validEmail(input.email) || typeof input.password !== 'string' || input.password.length < 8 || input.password.length > 128
      || typeof input.full_name !== 'string' || !input.full_name.trim() || input.full_name.trim().length > 100
      || typeof input.phone !== 'string' || !input.phone.trim() || input.phone.trim().length > 30
      || typeof input.delivery_address !== 'string' || !input.delivery_address.trim() || input.delivery_address.trim().length > 500) {
    return fail(res, 400, 'Name, valid email, phone, delivery address, and a password of at least 8 characters are required.');
  }
  if (input.delivery_schedule !== undefined && !['Weekly', 'Bi-weekly', 'Monthly'].includes(input.delivery_schedule)) {
    return fail(res, 400, 'Delivery schedule must be Weekly, Bi-weekly, or Monthly.');
  }
  if (input.subscription_plan !== undefined && !allowedSubscriptionPlans.has(input.subscription_plan)) {
    return fail(res, 400, 'Select a supported subscription box.');
  }
  if (input.delivery_area !== undefined && !allowedDeliveryAreas.has(input.delivery_area)) {
    return fail(res, 400, 'Select a supported delivery area.');
  }

  const identity = await signUp(input.email.trim(), input.password);
  const uid = identity.localId;
  const createdAt = new Date();
  const profileRef = db.collection(collections.users).doc(uid);
  const profile = {
    full_name: input.full_name.trim(),
    email: input.email.trim(),
    phone: input.phone.trim(),
    subscription_plan: input.subscription_plan || 'Family Essentials Pantry Box',
    delivery_schedule: typeof input.delivery_schedule === 'string' ? input.delivery_schedule : 'Weekly',
    delivery_address: input.delivery_address.trim(),
    delivery_area: typeof input.delivery_area === 'string' ? input.delivery_area : 'Mirpur 10',
    next_delivery_date: 'Not scheduled',
    order_cutoff: 'Not configured',
    role: 'customer',
    status: 'Active',
    createdAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp()
  };
  let profileCreated = false;
  try {
    await profileRef.create(profile);
    profileCreated = true;
    await auth.setCustomUserClaims(uid, { role: 'customer' });
  } catch (error) {
    if (profileCreated) {
      await profileRef.delete().catch(cleanupError => {
        console.error('New Firestore profile cleanup failed:', cleanupError.code || cleanupError.name);
      });
    }
    await auth.deleteUser(uid).catch(cleanupError => {
      console.error('New Firebase Auth account cleanup failed:', cleanupError.code || cleanupError.name);
    });
    throw error;
  }
  return res.status(201).json({
    success: true,
    user: safeUser(uid, {
      ...profile,
      createdAt: createdAt.toISOString(),
      updatedAt: createdAt.toISOString()
    }),
    idToken: identity.idToken,
    refreshToken: identity.refreshToken
  });
}));

app.get('/api/profile/:id', requireAuth, asyncRoute(async (req, res) => {
  if (req.params.id !== req.auth.uid && req.role !== 'operations') {
    return fail(res, 403, 'You may only view your own profile.');
  }
  const profile = await getUserProfile(req.params.id);
  if (!profile) return fail(res, 404, 'Profile not found.');
  return res.json({ success: true, data: safeUser(req.params.id, profile) });
}));

app.put('/api/profile/:id', requireAuth, asyncRoute(async (req, res) => {
  if (req.params.id !== req.auth.uid) return fail(res, 403, 'You may only update your own profile.');
  const profileRef = db.collection(collections.users).doc(req.auth.uid);
  const existing = await profileRef.get();
  if (!existing.exists) return fail(res, 404, 'Profile not found.');
  const input = req.body || {};
  const update = {};
  const fieldLimits = {
    full_name: 100,
    phone: 30,
    subscription_plan: 100,
    delivery_address: 500,
    delivery_area: 80
  };
  for (const [field, maxLength] of Object.entries(fieldLimits)) {
    if (input[field] !== undefined) {
      if (typeof input[field] !== 'string' || !input[field].trim() || input[field].trim().length > maxLength) {
        return fail(res, 400, `${field} must be a non-empty string of at most ${maxLength} characters.`);
      }
      update[field] = input[field].trim();
    }
  }
  if (input.delivery_schedule !== undefined) {
    if (!['Weekly', 'Bi-weekly', 'Monthly'].includes(input.delivery_schedule)) {
      return fail(res, 400, 'Delivery schedule must be Weekly, Bi-weekly, or Monthly.');
    }
    update.delivery_schedule = input.delivery_schedule;
  }
  if (input.subscription_plan !== undefined && !allowedSubscriptionPlans.has(update.subscription_plan)) {
    return fail(res, 400, 'Select a supported subscription box.');
  }
  if (input.delivery_area !== undefined && !allowedDeliveryAreas.has(update.delivery_area)) {
    return fail(res, 400, 'Select a supported delivery area.');
  }
  const authUpdates = {};
  if (input.email !== undefined) {
    if (!validEmail(input.email)) return fail(res, 400, 'A valid email address is required.');
    authUpdates.email = input.email.trim();
    update.email = input.email.trim();
  }
  if (input.password !== undefined) {
    if (typeof input.password !== 'string' || input.password.length < 8 || input.password.length > 128) {
      return fail(res, 400, 'Password must be between 8 and 128 characters long.');
    }
    authUpdates.password = input.password;
  }
  const originalProfile = existing.data();
  update.updatedAt = FieldValue.serverTimestamp();
  await profileRef.update(update);
  if (Object.keys(authUpdates).length) {
    try {
      await auth.updateUser(req.auth.uid, authUpdates);
    } catch (error) {
      const rollback = {};
      for (const field of Object.keys(update)) {
        if (field === 'updatedAt') continue;
        rollback[field] = Object.prototype.hasOwnProperty.call(originalProfile, field)
          ? originalProfile[field]
          : FieldValue.delete();
      }
      rollback.updatedAt = originalProfile.updatedAt || FieldValue.delete();
      await profileRef.update(rollback).catch(rollbackError => {
        console.error('Profile rollback after Firebase Auth update failure failed:', rollbackError.code || rollbackError.name);
      });
      throw error;
    }
  }
  const updated = await getUserProfile(req.auth.uid);
  return res.json({ success: true, user: safeUser(req.auth.uid, updated) });
}));

app.delete('/api/profile/:id', requireAuth, requireRole('customer'), asyncRoute(async (req, res) => {
  if (req.params.id !== req.auth.uid) return fail(res, 403, 'You may only delete your own account.');

  const uid = req.auth.uid;
  const profileRef = db.collection(collections.users).doc(uid);
  const profile = await profileRef.get();
  if (!profile.exists) return fail(res, 404, 'Profile not found.');

  const [orders, deliveries] = await Promise.all([
    listDocuments(collections.orders, ref => ref.where('userId', '==', uid)),
    listDocuments(collections.deliveries, ref => ref.where('customerId', '==', uid))
  ]);
  if (!canDeleteAccount(orders, deliveries)) {
    return fail(res, 409, 'Complete or cancel all active orders and deliveries before deleting this account.');
  }

  await profileRef.update({ status: 'Deletion pending', updatedAt: FieldValue.serverTimestamp() });
  await auth.revokeRefreshTokens(uid);

  const changes = [
    ...orders.map(order => ({
      ref: db.collection(collections.orders).doc(order.id),
      data: {
        userId: null,
        customerName: 'Deleted customer',
        deliveryAddress: FieldValue.delete(),
        customerPhone: FieldValue.delete()
      }
    })),
    ...deliveries.map(delivery => ({
      ref: db.collection(collections.deliveries).doc(delivery.id),
      data: {
        customerId: null,
        address: FieldValue.delete(),
        customerPhone: FieldValue.delete()
      }
    }))
  ];

  for (let index = 0; index < changes.length; index += 450) {
    const batch = db.batch();
    for (const change of changes.slice(index, index + 450)) batch.update(change.ref, change.data);
    await batch.commit();
  }

  try {
    await auth.deleteUser(uid);
  } catch (error) {
    if (error.code !== 'auth/user-not-found') throw error;
  }
  await profileRef.delete();
  return res.json({ success: true, anonymizedOrders: orders.length, anonymizedDeliveries: deliveries.length });
}));

app.get('/api/products', asyncRoute(async (req, res) => {
  const products = await getProducts();
  return res.json({ success: true, data: products.map(publicProduct) });
}));

app.post('/api/products', requireAuth, requireRole('operations'), asyncRoute(async (req, res) => {
  if (!validProduct(req.body)) return fail(res, 400, 'Product name, category, detail, and a positive price are required.');
  let image_url;
  if (req.body.imageDataUrl) {
    try {
      image_url = await storeProductImage(req.body.imageDataUrl);
    } catch (error) {
      if (error instanceof TypeError || error instanceof RangeError) return fail(res, 400, error.message);
      if (error.code === 'PRODUCT_IMAGE_STORAGE_NOT_CONFIGURED') return fail(res, 503, error.message);
      return fail(res, 503, 'Product image upload failed. Check Cloudinary settings in the server environment and try again.');
    }
  }
  const data = {
    name: req.body.name.trim(),
    category: req.body.category.trim(),
    detail: req.body.detail.trim(),
    price: Number(req.body.price),
    stockQuantity: req.body.stockQuantity,
    stock: req.body.stockQuantity === 0 ? 'Unavailable' : 'In stock',
    active: true,
    emoji: typeof req.body.emoji === 'string' ? req.body.emoji : '🧺',
    ...(image_url ? { image_url } : {}),
    createdAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp()
  };
  const productRef = db.collection(collections.products).doc();
  await productRef.create(data);
  return res.status(201).json({ success: true, data: { id: productRef.id, ...data } });
}));

app.put('/api/products/:id', requireAuth, requireRole('operations'), asyncRoute(async (req, res) => {
  const input = req.body || {};
  const requestedUpdate = {};
  const fieldLimits = { name: 100, category: 60, detail: 160, emoji: 16, stock: 20 };
  for (const field of Object.keys(fieldLimits)) {
    if (input[field] !== undefined) {
      if (typeof input[field] !== 'string' || (field !== 'detail' && !input[field].trim())
          || input[field].trim().length > fieldLimits[field]) {
        return fail(res, 400, `${field} must be a valid string of at most ${fieldLimits[field]} characters.`);
      }
      requestedUpdate[field] = input[field].trim();
    }
  }
  if (input.stock !== undefined && !['In stock', 'Low stock', 'Unavailable'].includes(requestedUpdate.stock)) {
    return fail(res, 400, 'Stock must be In stock, Low stock, or Unavailable.');
  }
  if (input.price !== undefined) {
    if (!Number.isFinite(Number(input.price)) || Number(input.price) <= 0 || Number(input.price) > 10000000) {
      return fail(res, 400, 'Price must be a positive number no greater than 10,000,000.');
    }
    requestedUpdate.price = Number(input.price);
  }
  if (input.stockQuantity !== undefined) {
    if (!Number.isSafeInteger(Number(input.stockQuantity)) || Number(input.stockQuantity) < 0) {
      return fail(res, 400, 'Stock quantity must be a non-negative integer.');
    }
    requestedUpdate.stockQuantity = Number(input.stockQuantity);
  }
  if (input.active !== undefined && input.active !== true) {
    return fail(res, 400, 'Products can be reactivated here only after a verified positive stock count is available.');
  }
  if (!Object.keys(requestedUpdate).length && input.active !== true) {
    return fail(res, 400, 'No valid product fields were supplied.');
  }

  if (input.imageDataUrl) {
    try {
      requestedUpdate.image_url = await storeProductImage(input.imageDataUrl);
    } catch (error) {
      if (error instanceof TypeError || error instanceof RangeError) return fail(res, 400, error.message);
      if (error.code === 'PRODUCT_IMAGE_STORAGE_NOT_CONFIGURED') return fail(res, 503, error.message);
      return fail(res, 503, 'Product image upload failed. Check Firebase Storage configuration and try again.');
    }
  }

  const ref = db.collection(collections.products).doc(req.params.id);
  const outcome = await db.runTransaction(async transaction => {
    const snapshot = await transaction.get(ref);
    if (!snapshot.exists) return { failure: { status: 404, message: 'Product not found.' } };
    const current = snapshot.data();
    const update = {
      ...requestedUpdate,
      updatedAt: FieldValue.serverTimestamp()
    };
    const stockUpdate = resolveProductStockUpdate(current, input.stock, requestedUpdate.stockQuantity);
    if (!stockUpdate) {
      return {
        failure: {
          status: 400,
          message: 'Stock status must agree with the verified numeric quantity. Zero stock must be marked Unavailable.'
        }
      };
    }
    Object.assign(update, stockUpdate);
    if (input.active === true) {
      const nextQuantity = update.stockQuantity ?? current.stockQuantity;
      const nextStock = update.stock ?? current.stock;
      if (!Number.isSafeInteger(nextQuantity) || nextQuantity <= 0 || nextStock === 'Unavailable') {
        return {
          failure: {
            status: 409,
            message: 'Record a positive verified stock quantity and mark the product In stock or Low stock before reactivating it.'
          }
        };
      }
      update.active = true;
    }
    transaction.update(ref, update);
    return { data: clean({ id: ref.id, ...current, ...update }) };
  });
  if (outcome.failure) return fail(res, outcome.failure.status, outcome.failure.message);
  return res.json({ success: true, data: outcome.data });
}));

app.delete('/api/products/:id', requireAuth, requireRole('operations'), asyncRoute(async (req, res) => {
  const ref = db.collection(collections.products).doc(req.params.id);
  const snapshot = await ref.get();
  if (!snapshot.exists) return fail(res, 404, 'Product not found.');
  await ref.update({ stock: 'Unavailable', active: false, updatedAt: FieldValue.serverTimestamp() });
  return res.json({ success: true });
}));

app.post('/api/orders', requireAuth, requireRole('customer'), asyncRoute(async (req, res) => {
  const profile = await getUserProfile(req.auth.uid);
  if (!profile) return fail(res, 403, 'Account profile is not configured.');
  const { items, schedule = 'Weekly', idempotencyKey } = req.body || {};
  if (!validOrderItems(items)) return fail(res, 400, 'Order must contain 1–50 valid items with quantities from 1 to 100.');
  if (typeof idempotencyKey !== 'string' || !/^[a-f0-9-]{36}$/i.test(idempotencyKey)) {
    return fail(res, 400, 'A valid order idempotency key is required.');
  }
  if (!['One-time', 'Weekly', 'Bi-weekly', 'Monthly'].includes(schedule)) return fail(res, 400, 'Unsupported delivery schedule.');

  let quantities;
  try {
    quantities = aggregateOrderItems(items);
  } catch (error) {
    return fail(res, 400, error.message);
  }
  const productRefs = [...quantities.keys()].map(id => db.collection(collections.products).doc(id));
  const orderId = createHash('sha256').update(`${req.auth.uid}:${idempotencyKey}`).digest('hex');
  const orderRef = db.collection(collections.orders).doc(orderId);
  const deliveryRef = db.collection(collections.deliveries).doc(orderRef.id);
  let replayedRequest = false;
  const order = await db.runTransaction(async transaction => {
    const existingOrder = await transaction.get(orderRef);
    if (existingOrder.exists) {
      replayedRequest = true;
      return existingOrder.data();
    }
    const snapshots = await transaction.getAll(...productRefs);
    const productsById = new Map(snapshots.map(snapshot => [snapshot.id, snapshot.exists ? snapshot.data() : null]));
    const orderItems = calculateOrderItems(quantities, productsById);
    const { subtotal, deliveryFee, totalAmount } = calculateOrderTotals(orderItems);
    const data = {
      id: orderRef.id,
      userId: req.auth.uid,
      customerName: profile.full_name,
      customerPhone: profile.phone,
      deliveryAddress: profile.delivery_address,
      deliveryArea: profile.delivery_area || 'Mirpur 10',
      schedule,
      subtotal,
      deliveryFee,
      totalAmount,
      status: 'Received',
      cycleStatus: 'Active',
      stockDeducted: true,
      items: orderItems,
      createdAt: Timestamp.now(),
      updatedAt: Timestamp.now()
    };
    transaction.create(orderRef, data);
    transaction.create(deliveryRef, {
      id: deliveryRef.id,
      orderId: orderRef.id,
      customerId: req.auth.uid,
      clusterRoute: data.deliveryArea,
      clusterArea: data.deliveryArea,
      address: data.deliveryAddress,
      customerPhone: profile.phone,
      itemsSummary: `${orderItems.reduce((sum, item) => sum + item.quantity, 0)} items`,
      status: 'Queued',
      assignedCourierUid: null,
      assignedCourierName: null,
      createdAt: Timestamp.now(),
      updatedAt: Timestamp.now()
    });
    for (const ref of productRefs) {
      const product = productsById.get(ref.id);
      if (Number.isFinite(product.stockQuantity)) {
        const stockQuantity = product.stockQuantity - quantities.get(ref.id);
        transaction.update(ref, {
          stockQuantity,
          ...(stockQuantity === 0 ? { stock: 'Unavailable' } : {}),
          updatedAt: Timestamp.now()
        });
      }
    }
    return data;
  });
  return res.status(replayedRequest ? 200 : 201).json({ success: true, order: clean(order) });
}));

app.get('/api/orders', requireAuth, requireRole('operations'), asyncRoute(async (req, res) => {
  const orders = await listDocuments(collections.orders, ref => ref.orderBy('createdAt', 'desc').limit(1000));
  return res.json({ success: true, data: clean(orders) });
}));

app.get('/api/orders/user/:userId', requireAuth, asyncRoute(async (req, res) => {
  if (req.params.userId !== req.auth.uid && req.role !== 'operations') {
    return fail(res, 403, 'You may only view your own orders.');
  }
  const orders = await listOrdersForUser(req.params.userId);
  return res.json({ success: true, data: clean(orders) });
}));

app.put('/api/orders/:id/status', requireAuth, requireRole('operations'), asyncRoute(async (req, res) => {
  const { status, outcome_note: outcomeNote = '' } = req.body || {};
  if (typeof outcomeNote !== 'string' || outcomeNote.length > 255) {
    return fail(res, 400, 'Outcome note must be a string of at most 255 characters.');
  }
  const orderRef = db.collection(collections.orders).doc(req.params.id);
  let notFound = false;
  let invalidTransition = false;
  let assignmentRequired = false;
  let stockRestoreFailed = false;
  await db.runTransaction(async transaction => {
    notFound = false;
    invalidTransition = false;
    assignmentRequired = false;
    stockRestoreFailed = false;
    const orderSnapshot = await transaction.get(orderRef);
    if (!orderSnapshot.exists) {
      notFound = true;
      return;
    }
    const previous = orderSnapshot.data().status;
    if (!statusTransitions[previous] || !statusTransitions[previous].has(status)) {
      invalidTransition = true;
      return;
    }
    let deliverySnapshot = null;
    if (status === 'Dispatched' || status === 'Cancelled') {
      deliverySnapshot = await transaction.get(db.collection(collections.deliveries).doc(req.params.id));
    }
    if (status === 'Dispatched'
        && (!deliverySnapshot || !deliverySnapshot.exists || !deliverySnapshot.data().assignedCourierUid)) {
      assignmentRequired = true;
      return;
    }
    if (status === 'Cancelled') {
      const orderData = orderSnapshot.data();
      const items = orderData.items || [];
      const productRefs = [...new Set(items.map(item => item.productId).filter(Boolean))]
        .map(id => db.collection(collections.products).doc(id));
      const stockSnapshots = productRefs.length ? await transaction.getAll(...productRefs) : [];
      const productsById = new Map(stockSnapshots.map(snapshot => [
        snapshot.id,
        snapshot.exists ? snapshot.data() : null
      ]));
      const stockUpdates = stockRestorationUpdates(items, productsById, orderData.stockDeducted);
      if (stockUpdates === null) {
        stockRestoreFailed = true;
        return;
      }
      for (const item of stockUpdates) {
        const productSnapshot = stockSnapshots.find(snapshot => snapshot.id === item.productId);
        transaction.update(productSnapshot.ref, { ...item.update, updatedAt: FieldValue.serverTimestamp() });
      }
    }
    transaction.update(orderRef, { status, outcomeNote: outcomeNote.trim(), updatedAt: FieldValue.serverTimestamp() });
    if (deliverySnapshot && deliverySnapshot.exists) {
      transaction.update(deliverySnapshot.ref, {
        status: status === 'Dispatched' ? 'Dispatched' : 'Cancelled',
        updatedAt: FieldValue.serverTimestamp()
      });
    }
  });
  if (notFound) return fail(res, 404, 'Order not found.');
  if (assignmentRequired) return fail(res, 409, 'Assign this delivery to a courier before dispatching the order.');
  if (stockRestoreFailed) return fail(res, 409, 'Stock could not be safely restored. Reconcile the affected product stock before cancelling this order.');
  if (invalidTransition) return fail(res, 409, 'Order status transition is not allowed.');
  return res.json({ success: true, status });
}));

app.put('/api/orders/:id/cycle', requireAuth, requireRole('customer'), asyncRoute(async (req, res) => {
  const { status } = req.body || {};
  if (!['Active', 'Paused', 'Skipped'].includes(status)) return fail(res, 400, 'Cycle status must be Active, Paused, or Skipped.');
  const ref = db.collection(collections.orders).doc(req.params.id);
  let failure = null;
  await db.runTransaction(async transaction => {
    failure = null;
    const snapshot = await transaction.get(ref);
    if (!snapshot.exists) {
      failure = { status: 404, message: 'Order not found.' };
      return;
    }
    if (snapshot.data().userId !== req.auth.uid) {
      failure = { status: 403, message: 'You may only update your own order cycle.' };
      return;
    }
    if (snapshot.data().status === 'Delivered' || snapshot.data().status === 'Cancelled') {
      failure = { status: 409, message: 'A completed or cancelled order cycle cannot be changed.' };
      return;
    }
    transaction.update(ref, { cycleStatus: status, updatedAt: FieldValue.serverTimestamp() });
  });
  if (failure) return fail(res, failure.status, failure.message);
  return res.json({ success: true, status });
}));

app.get('/api/procurement/receipts', requireAuth, requireRole('operations'), asyncRoute(async (req, res) => {
  const receipts = await listDocuments(collections.receipts, ref => ref.orderBy('createdAt', 'desc').limit(500));
  return res.json({ success: true, data: clean(receipts) });
}));

app.post('/api/procurement/receipt', requireAuth, requireRole('operations'), asyncRoute(async (req, res) => {
  const input = req.body || {};
  const productId = typeof input.productId === 'string' ? input.productId.trim() : '';
  const receivedUnits = Number(input.received_units);
  const acceptedUnits = Number(input.accepted_units);
  const rejectedUnits = Number(input.rejected_units);
  const unitCost = Number(input.unit_cost);
  const accountedUnits = acceptedUnits + rejectedUnits;
  if (!productId || productId.length > 128
      || typeof input.supplier_name !== 'string' || !input.supplier_name.trim() || input.supplier_name.trim().length > 120
      || !Number.isSafeInteger(receivedUnits) || !Number.isSafeInteger(acceptedUnits) || !Number.isSafeInteger(rejectedUnits)
      || receivedUnits <= 0 || acceptedUnits < 0 || rejectedUnits < 0
      || !Number.isSafeInteger(accountedUnits) || accountedUnits !== receivedUnits
      || !Number.isFinite(unitCost) || unitCost < 0 || unitCost > 10000000
      || (input.rejection_reason !== undefined && (typeof input.rejection_reason !== 'string' || input.rejection_reason.length > 255))) {
    return fail(res, 400, 'Enter a product, supplier (up to 120 characters), valid whole-unit counts, non-negative unit cost, and a rejection reason of at most 255 characters.');
  }
  const productRef = db.collection(collections.products).doc(productId);
  const receiptRef = db.collection(collections.receipts).doc();
  await db.runTransaction(async transaction => {
    const productSnapshot = await transaction.get(productRef);
    if (!productSnapshot.exists) {
      const error = new Error('Product not found.');
      error.status = 404;
      throw error;
    }
    const product = productSnapshot.data();
    const nextStock = stockAfterReceipt(product.stockQuantity, acceptedUnits);
    if (nextStock === null) {
      const error = new Error('Record a verified opening stock count and correct any invalid quantity before recording this receipt.');
      error.status = 409;
      throw error;
    }
    transaction.create(receiptRef, {
      id: receiptRef.id,
      productId,
      productName: product.name,
      supplierName: input.supplier_name.trim(),
      receivedUnits,
      acceptedUnits,
      rejectedUnits,
      unitCost,
      rejectionReason: typeof input.rejection_reason === 'string' ? input.rejection_reason.trim() : '',
      createdAt: Timestamp.now()
    });
    transaction.update(productRef, {
      stockQuantity: nextStock,
      ...(nextStock > 0 && product.stock === 'Unavailable' ? { stock: 'In stock' } : {}),
      updatedAt: FieldValue.serverTimestamp()
    });
  });
  return res.status(201).json({ success: true, receiptId: receiptRef.id });
}));

app.get('/api/staff/delivery', requireAuth, requireRole('operations'), asyncRoute(async (req, res) => {
  const staff = await listDocuments(collections.users, ref => ref.where('role', '==', 'delivery').limit(100));
  return res.json({
    success: true,
    data: staff.filter(isActiveCourierProfile)
      .map(user => ({ id: user.id, full_name: user.full_name || '', email: user.email || '' }))
  });
}));

app.put('/api/deliveries/:id/assignment', requireAuth, requireRole('operations'), asyncRoute(async (req, res) => {
  const courierUid = req.body && req.body.courierUid;
  if (typeof courierUid !== 'string' || !courierUid.trim()) {
    return fail(res, 400, 'A delivery courier account is required.');
  }
  const courierProfile = await getUserProfile(courierUid.trim());
  let courierAccount;
  try {
    courierAccount = await auth.getUser(courierUid.trim());
  } catch {
    return fail(res, 404, 'Courier account was not found.');
  }
  if (!isActiveCourierProfile(courierProfile) || courierAccount.disabled || courierAccount.customClaims?.role !== 'delivery') {
    return fail(res, 400, 'The selected account is not an active delivery-role account.');
  }

  const ref = db.collection(collections.deliveries).doc(req.params.id);
  let failure = null;
  const orderRef = db.collection(collections.orders).doc(req.params.id);
  await db.runTransaction(async transaction => {
    failure = null;
    const [snapshot, orderSnapshot] = await transaction.getAll(ref, orderRef);
    const assignmentError = validateDeliveryAssignment(
      snapshot.exists ? { ...snapshot.data(), id: snapshot.id } : null,
      orderSnapshot.exists ? { ...orderSnapshot.data(), id: orderSnapshot.id } : null
    );
    if (assignmentError) {
      failure = assignmentError;
      return;
    }
    const delivery = snapshot.data();
    transaction.update(ref, {
      orderId: orderSnapshot.id,
      assignedCourierUid: courierUid.trim(),
      assignedCourierName: courierProfile.full_name || courierAccount.displayName || courierAccount.email,
      assignedAt: FieldValue.serverTimestamp(),
      assignedBy: req.auth.uid,
      updatedAt: FieldValue.serverTimestamp()
    });
  });
  if (failure) return fail(res, failure.status, failure.message);
  return res.json({ success: true, assignedCourierUid: courierUid.trim() });
}));

app.post('/api/deliveries/:id/retry', requireAuth, requireRole('operations'), asyncRoute(async (req, res) => {
  const deliveryRef = db.collection(collections.deliveries).doc(req.params.id);
  const orderRef = db.collection(collections.orders).doc(req.params.id);
  let failure = null;
  await db.runTransaction(async transaction => {
    failure = null;
    const [deliverySnapshot, orderSnapshot] = await transaction.getAll(deliveryRef, orderRef);
    if (!deliverySnapshot.exists || !orderSnapshot.exists) {
      failure = { status: 404, message: 'The failed delivery or its order could not be found.' };
      return;
    }
    const updates = failedDeliveryRetryUpdates(
      { ...deliverySnapshot.data(), id: deliverySnapshot.id },
      { ...orderSnapshot.data(), id: orderSnapshot.id }
    );
    if (!updates) {
      failure = { status: 409, message: 'Only a failed delivery linked to a failed order can be retried.' };
      return;
    }
    transaction.update(deliveryRef, {
      ...updates.delivery,
      retryCount: FieldValue.increment(1),
      lastRetryAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp()
    });
    transaction.update(orderRef, {
      ...updates.order,
      updatedAt: FieldValue.serverTimestamp()
    });
  });
  if (failure) return fail(res, failure.status, failure.message);
  return res.json({ success: true, status: 'Queued', orderStatus: 'Preparing' });
}));

app.get('/api/deliveries', requireAuth, requireRole('operations', 'delivery'), asyncRoute(async (req, res) => {
  if (req.role === 'delivery' && !isActiveCourierProfile(await getUserProfile(req.auth.uid))) {
    return fail(res, 403, 'Your courier profile is inactive. Contact Operations.');
  }
  const deliveries = req.role === 'delivery'
    ? await listDocuments(collections.deliveries, ref => ref.where('assignedCourierUid', '==', req.auth.uid).limit(1000))
    : await listDocuments(collections.deliveries, ref => ref.limit(1000));
  const ordered = req.role === 'delivery' ? deliveries : deliveries.sort((a, b) =>
    String(a.clusterArea || a.cluster_area || a.clusterRoute || a.cluster_route || 'Area not set')
      .localeCompare(String(b.clusterArea || b.cluster_area || b.clusterRoute || b.cluster_route || 'Area not set')));
  return res.json({ success: true, data: clean(ordered) });
}));

app.put('/api/deliveries/:id', requireAuth, requireRole('delivery'), asyncRoute(async (req, res) => {
  if (!isActiveCourierProfile(await getUserProfile(req.auth.uid))) {
    return fail(res, 403, 'Your courier profile is inactive. Contact Operations.');
  }
  const { status, outcome_note: outcomeNote = '' } = req.body || {};
  if (!['Delivered', 'Failed'].includes(status) || typeof outcomeNote !== 'string'
      || outcomeNote.length > 255 || (status === 'Failed' && !outcomeNote.trim())) {
    return fail(res, 400, 'Delivery status must be Delivered or Failed; failed deliveries require a reason of at most 255 characters.');
  }
  const deliveryRef = db.collection(collections.deliveries).doc(req.params.id);
  const orderRef = db.collection(collections.orders).doc(req.params.id);
  await db.runTransaction(async transaction => {
    const deliverySnapshot = await transaction.get(deliveryRef);
    const orderSnapshot = await transaction.get(orderRef);
    const completionError = validateDeliveryCompletion(
      deliverySnapshot.exists ? { ...deliverySnapshot.data(), id: deliverySnapshot.id } : null,
      orderSnapshot.exists ? { ...orderSnapshot.data(), id: orderSnapshot.id } : null,
      req.auth.uid
    );
    if (completionError) {
      const error = new Error(completionError.message);
      error.status = completionError.status;
      throw error;
    }
    transaction.update(deliveryRef, { status, outcomeNote: outcomeNote.trim(), updatedAt: FieldValue.serverTimestamp() });
    transaction.update(orderRef, {
      status,
      ...(deliveryOutcomeNote(status, outcomeNote) !== null
        ? { outcomeNote: deliveryOutcomeNote(status, outcomeNote) }
        : { outcomeNote: FieldValue.delete() }),
      updatedAt: FieldValue.serverTimestamp()
    });
  });
  return res.json({ success: true, status });
}));

app.get('/api/ai/forecast', requireAuth, requireRole('operations'), asyncRoute(async (req, res) => {
  const forecasts = await buildForecast(4);
  return res.json({ success: true, data: forecasts });
}));

app.get('/api/reports/sales', requireAuth, requireRole('operations'), asyncRoute(async (req, res) => {
  const orders = await listOrdersSince(new Date(Date.now() - 28 * 86400000));
  const products = await getProducts();
  const productById = new Map(products.map(product => [product.id, product]));
  const sold = fulfilledProductUnits(orders);
  const soldIds = new Set(sold.map(item => item.productId));
  return res.json({
    success: true,
    data: {
      rangeDays: 28,
      totalRevenue: periodSales(orders, 28).revenue,
      rows: sold.map(item => ({
        productId: item.productId,
        name: productById.get(item.productId)?.name || item.productId,
        units: item.units
      })),
      zeroSales: products.filter(product => product.active !== false
        && product.stock !== 'Unavailable' && !soldIds.has(product.id))
        .map(product => ({ productId: product.id, name: product.name }))
    }
  });
}));

app.get('/api/ai/procurement', requireAuth, requireRole('operations'), asyncRoute(async (req, res) => {
  const [forecasts, products] = await Promise.all([buildForecast(4), getProducts()]);
  return res.json({ success: true, data: recommendProcurement(forecasts, products) });
}));

app.get('/api/ai/inventory', requireAuth, requireRole('operations'), asyncRoute(async (req, res) => {
  return res.json({ success: true, data: await inventoryReport() });
}));

app.get('/api/ai/recommendations', requireAuth, requireRole('customer'), asyncRoute(async (req, res) => {
  const budget = Number(req.query.budget);
  if (!Number.isFinite(budget) || budget < 0 || budget > 10000000) return fail(res, 400, 'A valid budget from 0 to 10,000,000 is required.');
  const [orders, products] = await Promise.all([listOrdersForUser(req.auth.uid), getProducts()]);
  return res.json({ success: true, data: recommendBasket(products, orders, budget) });
}));

app.get('/api/ai/delivery-groups', requireAuth, requireRole('operations'), asyncRoute(async (req, res) => {
  const deliveries = await listDocuments(collections.deliveries, ref => ref.limit(1000));
  return res.json({
    success: true,
    data: {
      groups: groupDeliveriesByArea(deliveries),
      limitation: 'Groups use delivery area labels only; road-distance routing requires coordinates or a routing service.'
    }
  });
}));


app.post('/api/ai/store-assistant', requireAssistantLimit, asyncRoute(async (req, res) => {
  const question = req.body && req.body.question;
  if (typeof question !== 'string' || !question.trim() || question.length > 1000) {
    return fail(res, 400, 'Question must be a non-empty string of at most 1000 characters.');
  }
  const history = Array.isArray(req.body && req.body.history)
    ? req.body.history.filter(message => message && ['user', 'assistant'].includes(message.role)
      && typeof message.content === 'string' && message.content.trim())
      .slice(-8).map(message => ({ role: message.role, content: message.content.trim().slice(0, 1200) }))
    : [];
  if (isSimpleGreeting(question)) {
    return res.json({ success: true, answer: 'Hi! Welcome to AgriBasket. How can I help you today?', aiGenerated: false });
  }
  const configuredModels = (process.env.OPENROUTER_MODELS || 'openrouter/free').split(',').map(model => model.trim()).filter(Boolean);
  const openRouterModels = configuredModels.filter(model => model === 'openrouter/free' || model.endsWith(':free'));
  if (openRouterModels.length === 0) openRouterModels.push('openrouter/free');
  const providers = [
    ...(process.env.GROQ_API_KEY ? [{ name: 'Groq', apiKey: process.env.GROQ_API_KEY, baseUrl: 'https://api.groq.com/openai/v1', models: [(process.env.GROQ_MODEL || 'openai/gpt-oss-20b')] }] : []),
    ...(process.env.OPENROUTER_API_KEY ? [{ name: 'OpenRouter', apiKey: process.env.OPENROUTER_API_KEY, baseUrl: 'https://openrouter.ai/api/v1', models: openRouterModels }] : [])
  ];
  // Give the public shopper assistant only the safe, customer-facing catalogue fields.
  const products = await getProducts();
  const storeContext = products
    .filter(product => product.active !== false)
    .map(product => ({
      name: product.name,
      category: product.category,
      detail: product.detail || '',
      price: Number.isFinite(Number(product.price)) ? Number(product.price) : null,
      availability: product.stock || (Number.isSafeInteger(product.stockQuantity)
        ? (product.stockQuantity > 0 ? 'In stock' : 'Unavailable')
        : 'Stock not verified')
    }));
  const answer = await generateConversationalAnswer(question.trim(), { providers, history, storeContext });
  return res.json({
    success: true,
    answer: answer || localConversationalFallback(question.trim()) || conversationFallback(question.trim()),
    aiGenerated: Boolean(answer),
    scope: 'public_store_conversation'
  });
}));

app.post('/api/ai/business-assistant', requireAuth, requireRole('operations'), requireAssistantLimit, asyncRoute(async (req, res) => {
  const question = req.body && req.body.question;
  if (typeof question !== 'string' || !question.trim() || question.length > 1000) {
    return fail(res, 400, 'Question must be a non-empty string of at most 1000 characters.');
  }
  const history = Array.isArray(req.body && req.body.history)
    ? req.body.history.filter(message => message && ['user', 'assistant'].includes(message.role)
      && typeof message.content === 'string' && message.content.trim())
      .slice(-12).map(message => ({ role: message.role, content: message.content.trim().slice(0, 2000) }))
    : [];
  const bangla = Array.from(question).some(character => {
    const code = character.codePointAt(0);
    return code >= 0x0980 && code <= 0x09FF;
  });
  // Handle standalone greetings before AI intent classification so "hi" can
  // never be mistaken for a request for a sales or inventory report.
  if (isSimpleGreeting(question)) {
    return res.json({
      success: true,
      answer: bangla
        ? 'হ্যালো! AgriBasket-এ স্বাগতম। কীভাবে সাহায্য করতে পারি?'
        : 'Hi! Welcome to AgriBasket. How can I help you today?',
      aiGenerated: false,
      groundedData: null,
      intent: 'conversation',
      language: bangla ? 'bn' : 'en'
    });
  }
  const configuredModels = (process.env.OPENROUTER_MODELS || 'openrouter/free').split(',').map(model => model.trim()).filter(Boolean);
  const openRouterModels = configuredModels.filter(model => model === 'openrouter/free' || model.endsWith(':free'));
  if (openRouterModels.length === 0) openRouterModels.push('openrouter/free');
  // Groq is the primary provider. OpenRouter remains available as a free fallback.
  const providers = [
    ...(process.env.GROQ_API_KEY ? [{
      name: 'Groq',
      apiKey: process.env.GROQ_API_KEY,
      baseUrl: 'https://api.groq.com/openai/v1',
      models: [(process.env.GROQ_MODEL || 'openai/gpt-oss-20b')]
    }] : []),
    ...(process.env.OPENROUTER_API_KEY ? [{
      name: 'OpenRouter',
      apiKey: process.env.OPENROUTER_API_KEY,
      baseUrl: 'https://openrouter.ai/api/v1',
      models: openRouterModels
    }] : [])
  ];
  // Ordinary chat goes straight to generation. Only likely business questions
  // or clear follow-ups need the extra intent-classification request.
  const businessTerms = /sales|revenue|turnover|earnings|sold|order|product|demand|forecast|procure|purchase|inventory|stock|delivery|supplier|how much|how many|show me|report|this week|last week|today|yesterday|koto|koita|kotogula|ajke|ei soptaho|ei mashe|বিক্রি|বিক্রয়|অর্ডার|পণ্য|চাহিদা|পূর্বাভাস|ক্রয়|কেনা|মজুত|স্টক|ডেলিভারি|সরবরাহকারী|কত|কয়টা|কয়টা|আজকে|গতকাল|এই সপ্তাহ|এই মাস|হিসাব/i;
  const followUp = /^(?:(?:and|also|what about|how about|then)\b|আর|তাহলে|গত|সেই|ওটা|ওই|এটার|এগুলো|আগের)/i.test(question.trim());
  const recentBusinessContext = history.slice(-6).some(message =>
    message.role === 'user' && businessTerms.test(message.content));
  const shouldClassify = businessTerms.test(question) || (followUp && recentBusinessContext);
  const intent = shouldClassify
    ? await classifyBusinessQuestion(question.trim(), { providers, history })
    : 'unknown';
  if (intent === 'unknown') {
    const conversationalAnswer = await generateConversationalAnswer(question.trim(), {
      providers,
      history
    });
    return res.json({
      success: true,
      answer: conversationalAnswer || localConversationalFallback(question.trim()) || conversationFallback(question.trim()),
      aiGenerated: Boolean(conversationalAnswer),
      groundedData: null,
      intent: 'conversation',
      language: bangla ? 'bn' : 'en'
    });
  }
  const result = await assistantFacts(intent);
  const groundedData = clean(result.data);
  const generatedAnswer = await generateBusinessAnswer(question.trim(), result.intent, groundedData, {
    providers,
    history: [...history, { role: 'user', content: question.trim() }]
  });
  if (!generatedAnswer && providers.length > 0) {
    return res.status(502).json({ success: false, message: 'The AI providers did not return an answer. Check Groq/OpenRouter model access, API keys, and Render logs, then try again.' });
  }
  return res.json({
    success: true,
    answer: generatedAnswer || assistantAnswer(result.intent, result.data, bangla),
    aiGenerated: Boolean(generatedAnswer),
    groundedData,
    intent: result.intent,
    language: bangla ? 'bn' : 'en',
    limitations: 'Business figures come from Firestore. Forecasts need order history; inventory risk needs batch and expiry records.'
  });
}));

app.get('/', (req, res) => res.sendFile(path.join(__dirname, 'public', 'index.html')));

app.use((req, res) => fail(res, 404, 'Route not found.'));
app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);
  if (error instanceof SyntaxError && error.status === 400 && 'body' in error) {
    return fail(res, 400, 'Invalid JSON payload.');
  }
  const status = Number.isInteger(error.status) ? error.status : 500;
  console.error('API request failed:', error.code || error.name || 'Error', error.message || '');
  return fail(res, status, status < 500 ? error.message : 'The request could not be completed.');
});

if (require.main === module) {
  app.listen(port, '0.0.0.0', () => {
    console.log(`AgriBasket API listening on port ${port} for Firebase project ${projectId}.`);
  });
}

module.exports = app;
