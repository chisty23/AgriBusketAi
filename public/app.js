/**
 * ============================================================================
 * AgriBasket Client Application (Vanilla JavaScript DOM + REST API Integration)
 * Architecture Flow:
 * [DOM User Input] -> [Client-Side Validation] -> [Authenticated REST API]
 * -> [Node.js / Express Server] -> [Firebase Authentication / Firestore]
 * -> [DOM Dynamic Manipulation (Immediate Re-render without full page reload)]
 * ============================================================================
 */

// ----------------------------------------------------------------------------
// 1. GLOBAL STATE & CONFIGURATION
// ----------------------------------------------------------------------------
const API_BASE_URL = window.location.protocol === 'file:'
  ? 'http://localhost:3000'
  : '';

let products = [
  // Rice and Grains
  { id: 'rice', name: 'Miniket rice', category: 'Rice and grains', detail: 'Premium · 5 kg', price: 420, stock: 'In stock', emoji: '🌾', image_url: 'https://images.unsplash.com/photo-1586201375761-83865001e31c?auto=format&fit=crop&w=500&q=80' },
  { id: 'nazir', name: 'Nazirshail rice', category: 'Rice and grains', detail: 'Regular · 5 kg', price: 390, stock: 'In stock', emoji: '🌾', image_url: 'https://images.unsplash.com/photo-1536304929831-ee1ca9d44906?auto=format&fit=crop&w=500&q=80' },
  { id: 'chinigura', name: 'Chinigura Aromatic Rice', category: 'Rice and grains', detail: 'Polao grade · 1 kg', price: 160, stock: 'In stock', emoji: '🍚', image_url: 'https://images.unsplash.com/photo-1516684732162-798a0062be99?auto=format&fit=crop&w=500&q=80' },
  { id: 'atta', name: 'Wheat atta', category: 'Rice and grains', detail: 'Chakki whole wheat · 2 kg', price: 110, stock: 'In stock', emoji: '🥖', image_url: 'https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=500&q=80' },
  { id: 'maida', name: 'Refined Maida', category: 'Rice and grains', detail: 'Super refined · 1 kg', price: 75, stock: 'In stock', emoji: '🌾', image_url: 'https://images.unsplash.com/photo-1574316071802-0d684efa7bf5?auto=format&fit=crop&w=500&q=80' },
  { id: 'suji', name: 'Semolina Suji', category: 'Rice and grains', detail: 'Roast grade · 500 g', price: 45, stock: 'In stock', emoji: '🥣', image_url: 'https://images.unsplash.com/photo-1608755728617-aefab37d2edd?auto=format&fit=crop&w=500&q=80' },

  // Pulses (Dal)
  { id: 'dal', name: 'Masoor dal', category: 'Pulses', detail: 'Deshi whole · 1 kg', price: 145, stock: 'In stock', emoji: '🫘', image_url: 'https://images.unsplash.com/photo-1585994192701-f1a505c817ee?auto=format&fit=crop&w=500&q=80' },
  { id: 'moong', name: 'Moong dal', category: 'Pulses', detail: 'Yellow split · 1 kg', price: 165, stock: 'Low stock', emoji: '🫘', image_url: 'https://images.unsplash.com/photo-1596797038530-2c107229654b?auto=format&fit=crop&w=500&q=80' },
  { id: 'chola', name: 'Chickpeas / Chola', category: 'Pulses', detail: 'Australian brown · 1 kg', price: 120, stock: 'In stock', emoji: '🫘', image_url: 'https://images.unsplash.com/photo-1515543904379-3d757afe72e3?auto=format&fit=crop&w=500&q=80' },
  { id: 'anchor', name: 'Anchor dal', category: 'Pulses', detail: 'Cooking grade · 1 kg', price: 85, stock: 'In stock', emoji: '🫘', image_url: 'https://images.unsplash.com/photo-1546833999-b9f581a1996d?auto=format&fit=crop&w=500&q=80' },

  // Oil & Ghee
  { id: 'oil', name: 'Soybean oil', category: 'Oil', detail: 'Fortified · 2 L', price: 328, stock: 'In stock', emoji: '🫙', image_url: 'https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?auto=format&fit=crop&w=500&q=80' },
  { id: 'mustard', name: 'Pure Mustard oil', category: 'Oil', detail: 'Cold pressed ghani · 1 L', price: 240, stock: 'In stock', emoji: '🍾', image_url: 'https://images.unsplash.com/photo-1608571423902-eed4a5ad8108?auto=format&fit=crop&w=500&q=80' },
  { id: 'ghee', name: 'Deshi Cow Ghee', category: 'Oil', detail: 'Aromatic · 500 g', price: 480, stock: 'In stock', emoji: '🧈', image_url: 'https://images.unsplash.com/photo-1628088062854-d1870b4553da?auto=format&fit=crop&w=500&q=80' },
  { id: 'sunflower', name: 'Sunflower Cooking Oil', category: 'Oil', detail: 'Heart healthy · 2 L', price: 410, stock: 'In stock', emoji: '🌻', image_url: 'https://images.unsplash.com/photo-1590779033100-9f60a05a013d?auto=format&fit=crop&w=500&q=80' },

  // Produce
  { id: 'potato', name: 'Potato', category: 'Produce', detail: 'Storage grade · 2 kg', price: 70, stock: 'In stock', emoji: '🥔', image_url: 'https://images.unsplash.com/photo-1518977676601-b53f82aba655?auto=format&fit=crop&w=500&q=80' },
  { id: 'onion', name: 'Deshi Onion', category: 'Produce', detail: 'Local farm fresh · 1 kg', price: 65, stock: 'In stock', emoji: '🧅', image_url: 'https://images.unsplash.com/photo-1618512496248-a07fe83aa8cb?auto=format&fit=crop&w=500&q=80' },
  { id: 'garlic', name: 'Garlic / Roshun', category: 'Produce', detail: 'Grade A · 500 g', price: 95, stock: 'In stock', emoji: '🧄', image_url: 'https://images.unsplash.com/photo-1540148426945-6cf22a6b2383?auto=format&fit=crop&w=500&q=80' },
  { id: 'ginger', name: 'Fresh Ginger / Ada', category: 'Produce', detail: 'Cleaned roots · 500 g', price: 110, stock: 'In stock', emoji: '🫚', image_url: 'https://images.unsplash.com/photo-1615485290382-441e4d049cb5?auto=format&fit=crop&w=500&q=80' },

  // Spices & Seasoning
  { id: 'turmeric', name: 'Turmeric powder', category: 'Spices', detail: 'Purity tested · 200 g', price: 70, stock: 'In stock', emoji: '🟡', image_url: 'https://images.unsplash.com/photo-1615485500704-8e990f9900f7?auto=format&fit=crop&w=500&q=80' },
  { id: 'chili', name: 'Red Chili powder', category: 'Spices', detail: 'Sun-dried hot · 200 g', price: 85, stock: 'In stock', emoji: '🌶️', image_url: 'https://images.unsplash.com/photo-1596040033229-a9821ebd058d?auto=format&fit=crop&w=500&q=80' },
  { id: 'coriander', name: 'Coriander / Dhonia', category: 'Spices', detail: 'Freshly ground · 200 g', price: 60, stock: 'In stock', emoji: '🌿', image_url: 'https://images.unsplash.com/photo-1599940824399-b87987ceb72a?auto=format&fit=crop&w=500&q=80' },
  { id: 'cumin', name: 'Cumin seed / Jeera', category: 'Spices', detail: 'Aromatic whole · 100 g', price: 110, stock: 'In stock', emoji: '🌰', image_url: 'https://images.unsplash.com/photo-1596040033282-3e2840049216?auto=format&fit=crop&w=500&q=80' },
  { id: 'salt', name: 'Iodized table salt', category: 'Spices', detail: 'Vacuum refined · 1 kg', price: 40, stock: 'In stock', emoji: '🧂', image_url: 'https://images.unsplash.com/photo-1518110925495-5fe2fda0442c?auto=format&fit=crop&w=500&q=80' },
  { id: 'sugar', name: 'Deshi Cane Sugar', category: 'Spices', detail: 'Unrefined brown · 1 kg', price: 135, stock: 'In stock', emoji: '🍬', image_url: 'https://images.unsplash.com/photo-1581441363689-1f3c3c414635?auto=format&fit=crop&w=500&q=80' }
];

let basket = {};
let schedule = 'Weekly';
let category = 'All';
let query = '';
let role = 'guest';
let page = 'account';
let lastOrder = null;
let userEarlierOrders = [];
let cyclePaused = false;
let toastTimer;

// Current subscriber profile (populated dynamically when user signs up or logs in)
let currentUser = null;
let isLoggedIn = false;
let recruiterDemoMode = false;
let demoOrderHistory = [];
let isConnectedToApi = false;
let authMode = 'login';
let authToken = localStorage.getItem('agribasket_id_token');
let authRefreshToken = localStorage.getItem('agribasket_refresh_token');
let refreshRequest = null;

const app = document.getElementById('app');

async function apiFetch(url, options = {}, retry = true) {
  const headers = new Headers(options.headers || {});
  if (authToken) headers.set('Authorization', `Bearer ${authToken}`);
  const response = await fetch(url, { ...options, headers });
  if (response.status !== 401 || !retry || !authRefreshToken || String(url).includes('/api/auth/refresh')) {
    return response;
  }
  try {
    if (!refreshRequest) {
      refreshRequest = fetch(`${API_BASE_URL}/api/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken: authRefreshToken })
      }).then(readApiResponse);
    }
    const refreshed = await refreshRequest;
    refreshRequest = null;
    saveAuthSession(refreshed.idToken, refreshed.uid, refreshed.refreshToken);
    return apiFetch(url, options, false);
  } catch (error) {
    refreshRequest = null;
    if (isLoggedIn || currentUser) {
      clearAuthSession();
      currentUser = null;
      isLoggedIn = false;
      role = 'guest';
      authMode = 'login';
      showPage('account');
      notify('Your session expired. Please sign in again.');
    } else {
      clearAuthSession();
    }
    return response;
  }
}

function saveAuthSession(token, userId, newRefreshToken) {
  authToken = token;
  authRefreshToken = newRefreshToken || authRefreshToken;
  localStorage.setItem('agribasket_id_token', token);
  localStorage.setItem('agribasket_user_id', userId);
  if (authRefreshToken) localStorage.setItem('agribasket_refresh_token', authRefreshToken);
}

function clearAuthSession() {
  authToken = null;
  authRefreshToken = null;
  localStorage.removeItem('agribasket_id_token');
  localStorage.removeItem('agribasket_refresh_token');
  localStorage.removeItem('agribasket_user_id');
}

async function readApiResponse(response) {
  const result = await response.json();
  if (!response.ok || !result.success) {
    const error = new Error(result.message || `Request failed (${response.status})`);
    error.status = response.status;
    throw error;
  }
  return result;
}

// ----------------------------------------------------------------------------
// 2. HELPER UTILITIES & FORMATTERS
// ----------------------------------------------------------------------------
const money = n => 'Tk ' + Number(n).toLocaleString('en-BD');
function basketItemProblem(product, quantity) {
  if (!product) return 'This product is no longer available in the catalogue.';
  if (product.active === false || product.stock === 'Unavailable') return 'This product is currently unavailable.';
  if (!Number.isFinite(Number(product.price)) || Number(product.price) <= 0) return 'This product has an invalid price. Contact the store.';
  if (!hasVerifiedStock(product)) return 'The store has not verified this product’s stock.';
  if (quantity > product.stockQuantity) return `Only ${product.stockQuantity} unit(s) remain. Reduce the quantity.`;
  if (quantity > 100) return 'The maximum is 100 units per product in one order.';
  return '';
}

const basketHasUnavailableItems = () => Object.entries(basket).some(([id, quantity]) =>
  basketItemProblem(products.find(item => item.id === id), quantity)
);
const basketHasTooManyProducts = () => Object.keys(basket).length > 50;

const subtotal = () => Object.entries(basket).reduce((sum, [id, quantity]) => {
  const product = products.find(item => item.id === id);
  return sum + (product ? product.price * quantity : 0);
}, 0);
const delivery = () => subtotal() ? 40 : 0;
const total = () => subtotal() + delivery();

function getInitials(name) {
  if (!name) return 'AB';
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
}

function formatRole(r) {
  if (r === 'operations') return 'Operations Manager';
  if (r === 'delivery') return 'Delivery Courier';
  return 'Subscriber';
}

function getCurrentRole() {
  return (isLoggedIn && currentUser) ? (currentUser.role || 'customer') : 'guest';
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function jsArg(value) {
  return "decodeURIComponent('" + encodeURIComponent(String(value)).replace(/'/g, '%27') + "')";
}

function notify(msg) {
  const t = document.getElementById('toast');
  if (!t) return;
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 2800);
}

function getAnimatedLogoSvg(size = 40, idPrefix = 'hero') {
  return `
    <div class="brand-logo-animated" style="width:${size}px;height:${size}px">
      <svg class="brand-svg" viewBox="0 0 44 44" fill="none" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="${idPrefix}LeafGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#34d399" />
            <stop offset="100%" stop-color="#059669" />
          </linearGradient>
          <linearGradient id="${idPrefix}BasketGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#10b981" />
            <stop offset="100%" stop-color="#047857" />
          </linearGradient>
          <linearGradient id="${idPrefix}AuraGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#ecfdf5" stop-opacity="0.95" />
            <stop offset="100%" stop-color="#d1fae5" stop-opacity="0.3" />
          </linearGradient>
        </defs>
        <circle class="logo-aura" cx="22" cy="22" r="20" fill="url(#${idPrefix}AuraGrad)" stroke="#a7f3d0" stroke-width="1.3" />
        <path class="logo-basket" d="M11 20H33L30 33C29.7 34.5 28.3 35.5 26.8 35.5H17.2C15.7 35.5 14.3 34.5 14 33L11 20Z" fill="url(#${idPrefix}BasketGrad)" />
        <path d="M13 24H31M15 28H29M18 32H26" stroke="#ffffff" stroke-width="1.4" stroke-linecap="round" stroke-opacity="0.45" />
        <path d="M16 20C16 14.5 18.5 11 22 11C25.5 11 28 14.5 28 20" stroke="#047857" stroke-width="2.2" stroke-linecap="round" />
        <g class="logo-sprout">
          <path d="M22 20C22 13 16 10 16 10C16 10 16 16 22 20Z" fill="url(#${idPrefix}LeafGrad)" />
          <path d="M22 20C22 14 27 11 27 11C27 11 27 17 22 20Z" fill="#10b981" />
          <circle cx="22" cy="14" r="1.5" fill="#fef08a" class="sprout-glow" />
        </g>
      </svg>
    </div>
  `;
}

// ----------------------------------------------------------------------------
// 3. CLIENT-SIDE VALIDATION FUNCTIONS
// ----------------------------------------------------------------------------
function validateEmail(email) {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(String(email).trim());
}

function validateLoginForm(email, password) {
  if (!email || !email.trim()) {
    return 'Please enter your email address.';
  }
  if (!validateEmail(email)) {
    return 'Please enter a valid email format (e.g. subscriber@agribasket.com).';
  }
  if (!password || !password.trim()) {
    return 'Please enter your password.';
  }
  return null;
}

function validateProfileForm(data) {
  if (!data.full_name || !data.full_name.trim()) {
    return 'Subscriber full name cannot be empty.';
  }
  if (!data.email || !data.email.trim()) {
    return 'Email address cannot be empty.';
  }
  if (!validateEmail(data.email)) {
    return 'Please provide a valid email format (e.g. name@domain.com).';
  }
  if (!data.phone || !data.phone.trim()) {
    return 'Phone number cannot be empty.';
  }
  if (!data.delivery_address || !data.delivery_address.trim()) {
    return 'Delivery address cannot be empty.';
  }
  if (!data.subscription_plan || !data.subscription_plan.trim()) {
    return 'Subscription plan is required.';
  }
  return null;
}

// ----------------------------------------------------------------------------
// 4. REST API CLIENT (fetch) & JSON PARSING
// ----------------------------------------------------------------------------

/**
 * Fetch profile data from Node.js REST API: GET /api/profile/:id
 * Injects response into currentUser and updates the DOM.
 */
async function fetchSubscriberProfile(id) {
  try {
    const response = await apiFetch(`${API_BASE_URL}/api/profile/${encodeURIComponent(id)}`);
    const result = await readApiResponse(response);

    currentUser = result.data;
    isLoggedIn = true;
    role = currentUser.role || 'customer';
    isConnectedToApi = true;
    currentUser.id = currentUser.id || id;

    // Update Header and Navigation DOM
    updateHeaderDOM();
    paintNav();

    // If currently on account page, update account view
    if (page === 'account') {
      renderAccount();
    }

    return currentUser;
  } catch (err) {
    console.warn(`[AgriBasket API] Could not load profile #${id} from REST API:`, err.message);
    if ([401, 403].includes(err.status)) clearAuthSession();
    currentUser = null;
    isLoggedIn = false;
    role = 'guest';
    updateHeaderDOM();
    paintNav();
    if (![401, 403].includes(err.status)) {
      notify('AgriBasket could not verify your account right now. Your saved sign-in has been kept; try again when the service is available.');
    }
    return null;
  }
}

function applyBasketRecommendation() {
  if (!basketRecommendation) return;
  basket = Object.fromEntries(basketRecommendation.items.map(item => [item.productId, item.quantity]));
  orderIdempotencyKey = null;
  basketRecommendation = null;
  paintNav();
  renderBasket();
}

/**
 * Authenticate against Node.js REST API: POST /api/login
 */
async function loginSubscriber(email, password) {
  const response = await apiFetch(`${API_BASE_URL}/api/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: email.trim(), password })
  });

  const result = await readApiResponse(response);

  currentUser = result.user;
  isLoggedIn = true;
  role = currentUser.role || 'customer';
  isConnectedToApi = true;
  saveAuthSession(result.idToken, currentUser.id, result.refreshToken);

  if (currentUser.role === 'customer' || !currentUser.role) {
    await loadUserOrdersFromMySQL();
  }

  updateHeaderDOM();
  paintNav();
  return currentUser;
}

/**
 * Send updated profile data to Node.js REST API: PUT /api/profile/:id
 */
async function updateSubscriberProfile(id, updatedData) {
  const response = await apiFetch(`${API_BASE_URL}/api/profile/${encodeURIComponent(id)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(updatedData)
  });

  const result = await readApiResponse(response);

  currentUser = result.user;
  isConnectedToApi = true;
  updateHeaderDOM();
  return currentUser;
}

// ----------------------------------------------------------------------------
// 5. DOM MANIPULATION & DYNAMIC INJECTION
// ----------------------------------------------------------------------------

function updateHeaderDOM() {
  const currentRole = getCurrentRole();
  const avatarEl = document.getElementById('avatar');
  if (avatarEl) {
    if (isLoggedIn && currentUser) {
      avatarEl.textContent = getInitials(currentUser.full_name);
      avatarEl.title = `Signed in as ${currentUser.full_name} (${formatRole(currentRole)})`;
    } else {
      avatarEl.textContent = 'AB';
      avatarEl.title = 'Sign In / Register';
    }
  }

  const demoEntry = document.getElementById('demo-entry');
  if (demoEntry) { demoEntry.textContent = recruiterDemoMode ? 'Exit Demo' : 'Explore Demo'; demoEntry.onclick = recruiterDemoMode ? exitRecruiterDemo : startRecruiterDemo; }
  const clusterPill = document.getElementById('clusterPill');
  if (clusterPill) {
    if (!isLoggedIn || !currentUser) {
      clusterPill.textContent = recruiterDemoMode ? 'Recruiter Demo · Sample Data' : 'Welcome · Please Sign In';
    } else if (currentRole === 'operations') {
      clusterPill.textContent = 'Staff · Operations Manager';
    } else if (currentRole === 'delivery') {
      clusterPill.textContent = 'Staff · Courier Fleet';
    } else if (currentRole === 'customer' && currentUser) {
      clusterPill.textContent = `${currentUser.delivery_area || 'Mirpur 10'} cluster`;
    } else {
      clusterPill.textContent = 'Dhaka cluster';
    }
  }
}

/**
 * Inject subscriber data directly into DOM elements by semantic ID
 * Re-renders DOM immediately without a full page reload!
 */
function injectProfileIntoDOM(user) {
  const elements = {
    'profile-name': user.full_name,
    'profile-email': user.email,
    'profile-phone': user.phone,
    'profile-plan': user.subscription_plan,
    'profile-schedule': user.delivery_schedule,
    'profile-address': user.delivery_address,
    'profile-area': user.delivery_area,
    'profile-next-delivery': user.next_delivery_date || 'Not scheduled',
    'profile-status': user.status || 'Active',
    'profile-cutoff': user.order_cutoff || 'Not configured',
    'profile-id-tag': `Subscriber #${user.id}`,
    'sidebar-name': user.full_name,
    'sidebar-email': user.email
  };

  for (const [id, value] of Object.entries(elements)) {
    const el = document.getElementById(id);
    if (el) {
      el.textContent = value;
    }
  }

  // Also populate the Edit Form fields
  populateEditFormInputs(user);
}

function populateEditFormInputs(user) {
  const nameInput = document.getElementById('edit-name');
  if (nameInput) nameInput.value = user.full_name || '';

  const emailInput = document.getElementById('edit-email');
  if (emailInput) emailInput.value = user.email || '';

  const phoneInput = document.getElementById('edit-phone');
  if (phoneInput) phoneInput.value = user.phone || '';

  const planInput = document.getElementById('edit-plan');
  if (planInput) planInput.value = user.subscription_plan || 'Family Essentials Pantry Box';

  const scheduleInput = document.getElementById('edit-schedule');
  if (scheduleInput) scheduleInput.value = user.delivery_schedule || 'Weekly';

  const addressInput = document.getElementById('edit-address');
  if (addressInput) addressInput.value = user.delivery_address || '';

  const areaInput = document.getElementById('edit-area');
  if (areaInput) areaInput.value = user.delivery_area || 'Mirpur 10';

}

// ----------------------------------------------------------------------------
// 6. EVENT HANDLERS (Login, Profile Update, Logout)
// ----------------------------------------------------------------------------

async function handleLogin(event) {
  if (event) event.preventDefault();

  const emailInput = document.getElementById('login-email');
  const passwordInput = document.getElementById('login-password');
  const errorBox = document.getElementById('login-error');
  const loginBtn = document.getElementById('login-btn');

  const email = emailInput ? emailInput.value.trim() : '';
  const password = passwordInput ? passwordInput.value : '';

  // 1. Client-Side Input Validation
  const validationError = validateLoginForm(email, password);
  if (validationError) {
    if (errorBox) {
      errorBox.textContent = validationError;
      errorBox.style.display = 'block';
    }
    return;
  }

  if (errorBox) errorBox.style.display = 'none';
  if (loginBtn) {
    loginBtn.disabled = true;
    loginBtn.textContent = 'Authenticating...';
  }

  try {
    // 2. REST API Request (POST /api/login)
    await loginSubscriber(email, password);
    notify(`Welcome back, ${currentUser.full_name} (${formatRole(currentUser.role)})!`);
    
    // Redirect user to their stakeholder primary workspace
    if (currentUser.role === 'operations') {
      showPage('procurement');
    } else if (currentUser.role === 'delivery') {
      showPage('deliveries');
    } else {
      showPage('catalogue');
    }
  } catch (err) {
    if (errorBox) {
      errorBox.textContent = err.message || 'Authentication failed. Please verify credentials.';
      errorBox.style.display = 'block';
    }
  } finally {
    if (loginBtn) {
      loginBtn.disabled = false;
      loginBtn.textContent = 'Sign In';
    }
  }
}

function toggleSignupRoleFields(selectedRole) {
  const subscriberFields = document.getElementById('subscriber-specific-fields');
  const addressLabel = document.getElementById('signup-address-label');
  const addressInput = document.getElementById('signup-address');

  if (subscriberFields) {
    subscriberFields.style.display = (selectedRole === 'customer') ? 'block' : 'none';
  }

  if (addressLabel && addressInput) {
    if (selectedRole === 'operations') {
      addressLabel.textContent = 'Office / Hub Location *';
      addressInput.placeholder = 'e.g. AgriBasket Central Hub, Mirpur 10';
      if (!addressInput.value || !addressInput.value.includes('Hub')) {
        addressInput.value = 'AgriBasket Central Operations Hub, Mirpur 10';
      }
    } else if (selectedRole === 'delivery') {
      addressLabel.textContent = 'Depot / Base Station *';
      addressInput.placeholder = 'e.g. Courier Distribution Depot, Mirpur 11';
      if (!addressInput.value || !addressInput.value.includes('Depot')) {
        addressInput.value = 'Mirpur Courier Fleet Depot, Mirpur 11';
      }
    } else {
      addressLabel.textContent = 'Delivery Address *';
      addressInput.placeholder = 'House 12, Road 5, Mirpur 10';
      if (addressInput.value.includes('Hub') || addressInput.value.includes('Depot')) {
        addressInput.value = '';
      }
    }
  }
}

async function handleSignup(event) {
  if (event) event.preventDefault();

  const selectedRole = 'customer';

  const nameInput = document.getElementById('signup-name');
  const emailInput = document.getElementById('signup-email');
  const passwordInput = document.getElementById('signup-password');
  const phoneInput = document.getElementById('signup-phone');
  const planInput = document.getElementById('signup-plan');
  const scheduleInput = document.getElementById('signup-schedule');
  const areaInput = document.getElementById('signup-area');
  const addressInput = document.getElementById('signup-address');
  const errorBox = document.getElementById('signup-error');
  const signupBtn = document.getElementById('signup-btn');

  const payload = {
    full_name: nameInput ? nameInput.value.trim() : '',
    email: emailInput ? emailInput.value.trim() : '',
    password: passwordInput ? passwordInput.value : '',
    phone: phoneInput ? phoneInput.value.trim() : '',
    subscription_plan: selectedRole === 'customer' 
      ? (planInput ? planInput.value : 'Family Essentials Pantry Box')
      : (selectedRole === 'operations' ? 'Operations Management' : 'Fleet Dispatch'),
    delivery_schedule: selectedRole === 'customer' 
      ? (scheduleInput ? scheduleInput.value : 'Weekly')
      : 'Daily',
    delivery_area: areaInput ? areaInput.value : 'Mirpur 10',
    delivery_address: addressInput ? addressInput.value.trim() : (selectedRole === 'customer' ? '' : 'AgriBasket Hub, Mirpur, Dhaka'),
    next_delivery_date: 'Not scheduled',
    status: 'Active',
    order_cutoff: 'Not configured'
  };

  // Client-side validation
  if (!payload.full_name || !payload.email || !payload.password || !payload.phone || !payload.delivery_address) {
    if (errorBox) {
      errorBox.textContent = 'Please fill out all required fields.';
      errorBox.style.display = 'block';
    }
    return;
  }

  if (!validateEmail(payload.email)) {
    if (errorBox) {
      errorBox.textContent = 'Please provide a valid email format (e.g. user@domain.com).';
      errorBox.style.display = 'block';
    }
    return;
  }

  if (payload.password.length < 8) {
    if (errorBox) {
      errorBox.textContent = 'Password must be at least 8 characters long.';
      errorBox.style.display = 'block';
    }
    return;
  }

  if (errorBox) errorBox.style.display = 'none';
  if (signupBtn) {
    signupBtn.disabled = true;
    signupBtn.textContent = 'Registering Account...';
  }

  try {
    const response = await apiFetch(`${API_BASE_URL}/api/profile`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    const result = await readApiResponse(response);

    currentUser = result.user;
    isLoggedIn = true;
    role = currentUser.role || 'customer';
    isConnectedToApi = true;
    authMode = 'login';
    saveAuthSession(result.idToken, currentUser.id, result.refreshToken);

    updateHeaderDOM();
    paintNav();
    notify(`Account registered! Welcome to AgriBasket, ${currentUser.full_name} (${formatRole(currentUser.role)})`);

    if (currentUser.role === 'operations') {
      showPage('procurement');
    } else if (currentUser.role === 'delivery') {
      showPage('deliveries');
    } else {
      showPage('catalogue');
    }
  } catch (err) {
    if (errorBox) {
      errorBox.textContent = err.message || 'Registration failed.';
      errorBox.style.display = 'block';
    }
  } finally {
    if (signupBtn) {
      signupBtn.disabled = false;
      signupBtn.textContent = 'Complete Registration';
    }
  }
}

async function handleProfileUpdate(event) {
  if (event) event.preventDefault();

  const alertBox = document.getElementById('edit-form-alert');
  const saveBtn = document.getElementById('save-profile-btn');
  const isCustomer = (currentUser?.role || 'customer') === 'customer';

  const payload = {
    full_name: document.getElementById('edit-name')?.value.trim() || '',
    email: document.getElementById('edit-email')?.value.trim() || '',
    phone: document.getElementById('edit-phone')?.value.trim() || ''
  };

  if (isCustomer) {
    payload.subscription_plan = document.getElementById('edit-plan')?.value || '';
    payload.delivery_schedule = document.getElementById('edit-schedule')?.value || 'Weekly';
    payload.delivery_address = document.getElementById('edit-address')?.value.trim() || '';
    payload.delivery_area = document.getElementById('edit-area')?.value || 'Mirpur 10';
  }

  const passwordVal = document.getElementById('edit-password')?.value;
  if (passwordVal && passwordVal.trim()) {
    payload.password = passwordVal.trim();
  }

  const validationError = isCustomer
    ? validateProfileForm(payload)
    : (!payload.full_name ? 'Name cannot be empty.'
      : !validateEmail(payload.email) ? 'Please provide a valid email address.'
        : !payload.phone ? 'Phone number cannot be empty.'
          : payload.password && payload.password.length < 8 ? 'Password must be at least 8 characters long.' : null);

  if (validationError) {
    if (alertBox) {
      alertBox.className = 'form-alert error';
      alertBox.textContent = validationError;
      alertBox.style.display = 'block';
    }
    return;
  }

  if (alertBox) alertBox.style.display = 'none';
  if (saveBtn) {
    saveBtn.disabled = true;
    saveBtn.textContent = 'Saving to Database...';
  }

  try {
    const updated = await updateSubscriberProfile(currentUser.id, payload);
    injectProfileIntoDOM(updated);
    updateHeaderDOM();

    if (alertBox) {
      alertBox.className = 'form-alert success';
      alertBox.textContent = 'Profile updated successfully.';
      alertBox.style.display = 'block';
    }
    notify('Profile updated successfully.');
  } catch (err) {
    console.error('Update error:', err);
    if (alertBox) {
      alertBox.className = 'form-alert error';
      alertBox.textContent = `Update failed: ${err.message}`;
      alertBox.style.display = 'block';
    }
    notify(`Profile update failed: ${err.message}`);
  } finally {
    if (saveBtn) {
      saveBtn.disabled = false;
      saveBtn.textContent = 'Save Changes to Database';
    }
  }
}

function handleLogout() {
  clearAuthSession();
  currentUser = null;
  isLoggedIn = false;
  basket = {};
  orderIdempotencyKey = null;
  lastOrder = null;
  userEarlierOrders = [];
  role = 'guest';
  authMode = 'login';
  notify('Signed out from AgriBasket');
  updateHeaderDOM();
  paintNav();
  showPage('account');
}

function fillLoginCredentials(email, password) {
  const emailInput = document.getElementById('login-email');
  const passwordInput = document.getElementById('login-password');
  const errorBox = document.getElementById('login-error');

  if (emailInput) emailInput.value = email;
  if (passwordInput) passwordInput.value = password;
  if (errorBox) errorBox.style.display = 'none';
}

function handleBrandClick() {
  if (!isLoggedIn || !currentUser) {
    authMode = 'login';
    showPage('account');
    return;
  }
  const currentRole = currentUser.role || 'customer';
  if (currentRole === 'operations') {
    showPage('procurement');
  } else if (currentRole === 'delivery') {
    showPage('deliveries');
  } else {
    showPage('catalogue');
  }
}

// ----------------------------------------------------------------------------
// 7. NAVIGATION & ROLE-BASED ACCESS CONTROL (RBAC) ROUTING
// ----------------------------------------------------------------------------

function startRecruiterDemo() { recruiterDemoMode = true; clearAuthSession(); currentUser = { id:'recruiter-demo-local', role:'customer', full_name:'Recruiter Demo', email:'demo@agribasket.local', delivery_address:'Sample address · no real delivery', delivery_area:'Dhaka' }; isLoggedIn=true; role='customer'; basket={}; lastOrder=null; userEarlierOrders=demoOrderHistory; products=products.map(product=>({...product,active:product.active!==false,stockQuantity:Number.isSafeInteger(product.stockQuantity)&&product.stockQuantity>0?product.stockQuantity:12,stock:product.stock==='Unavailable'?'In stock':(product.stock||'In stock')})); updateHeaderDOM(); showPage('catalogue'); notify('Recruiter demo started. Orders are simulated and never saved to the live database.'); }
function exitRecruiterDemo() { recruiterDemoMode=false; currentUser=null; isLoggedIn=false; basket={}; lastOrder=null; userEarlierOrders=[]; role='guest'; authMode='login'; updateHeaderDOM(); paintNav(); showPage('catalogue'); notify('Demo session ended.'); }

function getNavLinks() {
  if (!isLoggedIn || !currentUser) {
    return [
      ['catalogue', 'Catalogue'],
      ['account', 'Sign In'],
      ['signup', 'Register']
    ];
  }

  const currentRole = currentUser.role || 'customer';

  if (currentRole === 'operations') {
    return [
      ['procurement', 'Operations Dashboard'],
      ['deliveries', 'Delivery Operations'],
      ['sales', 'Sales Reports'],
      ['account', 'Manager Profile']
    ];
  }

  if (currentRole === 'delivery') {
    return [
      ['deliveries', 'Courier Stops'],
      ['account', 'Courier Profile']
    ];
  }

  // Customer (Authenticated Household Subscriber)
  const basketCount = Object.values(basket).reduce((a, b) => a + b, 0);
  return [
    ['catalogue', 'Catalogue'],
    ['basket', `Basket${basketCount ? ' (' + basketCount + ')' : ''}`],
    ['orders', 'My Orders'],
    ['account', 'My Profile']
  ];
}

function paintNav() {
  const links = getNavLinks();
  const navEl = document.getElementById('nav');
  if (navEl) {
    navEl.innerHTML = links.map(([id, label]) => {
      let isActive = false;
      if (!isLoggedIn) {
        if (id === 'catalogue') isActive = (page === 'catalogue');
        else if (id === 'signup') isActive = (authMode === 'signup');
        else if (id === 'account') isActive = (authMode === 'login');
      } else {
        isActive = (page === id);
      }
      return `<button class="${isActive ? 'active' : ''}" onclick="showPage('${id}')">${label}</button>`;
    }).join('');
  }
  updateHeaderDOM();
}

function showPage(p) {
  // Guests may browse the public catalogue, but all account and ordering actions require sign-in.
  if (!isLoggedIn || !currentUser) {
    if (p === 'catalogue') {
      page = 'catalogue';
      paintNav();
      renderCatalogue();
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (p === 'signup') authMode = 'signup';
    else authMode = 'login';
    page = 'account';
    paintNav();
    renderAccount();
    window.scrollTo({ top: 0, behavior: 'smooth' });
    return;
  }

  // Authenticated Role Access Guard
  const currentRole = currentUser.role || 'customer';
  if (currentRole === 'operations') {
    const allowed = ['procurement', 'deliveries', 'sales', 'account'];
    if (!allowed.includes(p)) p = 'procurement';
  } else if (currentRole === 'delivery') {
    const allowed = ['deliveries', 'account'];
    if (!allowed.includes(p)) p = 'deliveries';
  } else {
    // Customer
    const allowed = ['catalogue', 'basket', 'review', 'orders', 'account'];
    if (!allowed.includes(p)) p = 'catalogue';
  }

  page = p;
  paintNav();

  if (p === 'catalogue') renderCatalogue();
  else if (p === 'basket') renderBasket();
  else if (p === 'review') renderReview();
  else if (p === 'orders') {
    renderOrders();
    loadUserOrdersFromMySQL().then(() => renderOrders());
  }
  else if (p === 'account') renderAccount();
  else if (p === 'procurement') {
    renderProcurement();
    Promise.all([loadOrdersForOperations(), loadDeliveriesFromMySQL(), loadProcurementData()])
      .then(() => renderProcurement());
  }
  else if (p === 'deliveries') {
    renderDeliveries();
    loadDeliveriesFromMySQL().then(() => renderDeliveries());
  }
  else if (p === 'sales') {
    renderSales();
    loadSalesReport().then(() => renderSales());
  }
  else renderCatalogue();

  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function setCategory(c) {
  category = c;
  renderCatalogue();
}

function hasVerifiedStock(product) { return Number.isSafeInteger(product?.stockQuantity) && (recruiterDemoMode ? product.stockQuantity > 0 : product.stockQuantity >= 0); }

function changeQty(id, delta) {
  if (!isLoggedIn || !currentUser) {
    notify('Please sign in to add products to your basket.');
    showPage('account');
    return;
  }
  const p = products.find(x => x.id === id);
  if (!p || p.active === false || p.stock === 'Unavailable' || !hasVerifiedStock(p) || p.stockQuantity === 0) return;
  if (delta > 0 && (basket[id] || 0) >= 100) return notify('The maximum is 100 units per product in one order.');
  if (delta > 0 && !(basket[id] || 0) && Object.keys(basket).length >= 50) return notify('A checkout can contain up to 50 different products.');
  if (delta > 0 && Number.isFinite(p.stockQuantity) && (basket[id] || 0) >= p.stockQuantity) {
    return notify('Requested quantity exceeds available stock.');
  }
  basket[id] = Math.max(0, (basket[id] || 0) + delta);
  if (!basket[id]) delete basket[id];
  orderIdempotencyKey = null;
  paintNav();
  renderCatalogue();
}

function addItem(id) {
  if (!isLoggedIn || !currentUser) {
    notify('Please sign in to add products to your basket.');
    showPage('account');
    return;
  }
  const product = products.find(p => p.id === id);
  if (!product || product.active === false || product.stock === 'Unavailable' || !hasVerifiedStock(product) || product.stockQuantity === 0) {
    return notify('This product is unavailable until the store verifies its stock.');
  }
  if ((basket[id] || 0) >= 100) return notify('The maximum is 100 units per product in one order.');
  if (!(basket[id] || 0) && Object.keys(basket).length >= 50) return notify('A checkout can contain up to 50 different products.');
  if (Number.isFinite(product.stockQuantity) && (basket[id] || 0) >= product.stockQuantity) {
    return notify('Requested quantity exceeds available stock.');
  }
  basket[id] = (basket[id] || 0) + 1;
  orderIdempotencyKey = null;
  paintNav();
  renderCatalogue();
  notify(product.name + ' added to basket');
}

function basketQty(id, delta) {
  const product = products.find(item => item.id === id);
  if (delta > 0 && !(basket[id] || 0) && Object.keys(basket).length >= 50) return notify('A checkout can contain up to 50 different products.');
  if (delta > 0 && (!product || product.active === false || product.stock === 'Unavailable'
      || !hasVerifiedStock(product) || product.stockQuantity === 0
      || (basket[id] || 0) >= product.stockQuantity || (basket[id] || 0) >= 100)) {
    return notify('Requested quantity exceeds verified available stock.');
  }
  basket[id] = Math.max(0, (basket[id] || 0) + delta);
  if (!basket[id]) delete basket[id];
  orderIdempotencyKey = null;
  renderBasket();
  paintNav();
}

function setSchedule(s) {
  schedule = s;
  orderIdempotencyKey = null;
  renderBasket();
}

// ----------------------------------------------------------------------------
// 8. PAGE RENDERING FUNCTIONS
// ----------------------------------------------------------------------------

function renderCatalogueProducts() {
  const grid = document.getElementById('catalogue-products');
  if (!grid) return;
  const list = products.filter(p =>
    p.active !== false &&
    (category === 'All' || p.category === category) &&
    (`${p.name} ${p.category} ${p.detail}`.toLowerCase().includes(query.toLowerCase()))
  );
  grid.innerHTML = list.map(p => productCard(p)).join('')
    || '<div class="panel">No products match that search.</div>';
}

function renderCatalogue() {
  const cats = ['All', ...new Set(products
    .filter(product => product.active !== false && typeof product.category === 'string' && product.category.trim())
    .map(product => product.category.trim())
    .sort((a, b) => a.localeCompare(b)))];

  app.innerHTML = `
    <div class="catalogue-top">
      <div>
        <div class="eyebrow">A pantry that follows your routine</div>
        <h1 class="page-title">Catalogue</h1>
        <p class="subhead">${escapeHtml(currentUser?.delivery_area || 'Mirpur 10')} cluster <span> · </span> active products <span> · </span> prices set by the operator</p>
      </div>
      <input class="search" aria-label="Search staples" placeholder="⌕  Search staples" value="${escapeHtml(query)}" oninput="query=this.value;renderCatalogueProducts()" />
    </div>
    <div class="categories">
      ${cats.map(c => `<button class="chip ${category === c ? 'active' : ''}" onclick="setCategory(decodeURIComponent('${encodeURIComponent(c).replaceAll("'", '%27')}'))">${escapeHtml(c)}</button>`).join('')}
    </div>
    <div class="grid" id="catalogue-products"></div>
    <p class="footnote">Choose a schedule preference for this order. Each checkout creates one order.</p>
  `;
  renderCatalogueProducts();
}

function productCard(p) {
  const q = basket[p.id] || 0;
  const emoji = escapeHtml(p.emoji || '🧺');
  const verifiedStock = hasVerifiedStock(p);
  const none = p.stock === 'Unavailable' || !verifiedStock || p.stockQuantity === 0;
  const stockLabel = !verifiedStock ? 'Stock not verified' : p.stockQuantity === 0 ? 'Out of stock' : p.stock || 'In stock';
  const imgUrl = p.image_url || '';

  return `
    <article class="product">
      <div class="product-photo-wrap">
        ${imgUrl ? `<img src="${escapeHtml(imgUrl)}" alt="${escapeHtml(p.name)}" class="product-photo" loading="lazy" onerror="this.style.display='none';this.nextElementSibling.style.display='grid'" />` : ''}
        <div class="product-photo-fallback" style="${imgUrl ? 'display:none' : 'display:grid'}">${emoji}</div>
        <span class="product-badge-emoji">${emoji}</span>
      </div>
      <div class="product-top">
        <span class="category">${escapeHtml(p.category)}</span>
        <span class="stock ${!verifiedStock || p.stockQuantity === 0 || p.stock === 'Unavailable' ? 'none' : p.stock === 'Low stock' ? 'low' : 'good'}">${escapeHtml(stockLabel)}</span>
      </div>
      <h3>${escapeHtml(p.name)}</h3>
      <div class="detail">${escapeHtml(p.detail)}</div>
      ${p.demoData ? `<div class="detail" style="margin-top:5px;color:#8a5a13">Demo stock: ${Number(p.stockQuantity || 0)} units · Quality: pending physical inspection</div>` : ''}
      <div class="price">${money(p.price)}</div>
      <div class="product-bottom">
        <div class="qty">
          <button aria-label="Decrease ${escapeHtml(p.name)}" onclick="changeQty(${jsArg(p.id)},-1)" ${q === 0 ? 'disabled' : ''}>−</button>
          <span>${q}</span>
          <button aria-label="Increase ${escapeHtml(p.name)}" onclick="changeQty(${jsArg(p.id)},1)" ${none || q >= p.stockQuantity || q >= 100 || (!q && Object.keys(basket).length >= 50) ? 'disabled' : ''}>+</button>
        </div>
        <button class="primary" ${none || q >= p.stockQuantity || q >= 100 || (!q && Object.keys(basket).length >= 50) ? 'disabled' : ''} onclick="addItem(${jsArg(p.id)})">${none ? (verifiedStock ? 'Unavailable' : 'Stock check needed') : q >= 100 ? 'Order limit reached' : q >= p.stockQuantity ? 'Max stock' : !q && Object.keys(basket).length >= 50 ? 'Product limit reached' : q ? 'Add more' : 'Add'}</button>
      </div>
    </article>
  `;
}

function renderBasket() {
  if (!Object.keys(basket).length) {
    app.innerHTML = `
      <div class="eyebrow">Your next delivery starts here</div>
      <h1 class="page-title">Basket</h1>
      <div class="panel empty">
        <div class="product-visual">🧺</div>
        <h2>Your basket is empty</h2>
        <p>Add a few pantry staples to get started.</p>
        <button class="primary" onclick="showPage('catalogue')">Browse catalogue</button>
      </div>
    `;
    return;
  }

  app.innerHTML = `
    <div class="eyebrow">Review your quantities and delivery rhythm</div>
    <h1 class="page-title">Your basket</h1>
    <p class="subhead">${Object.keys(basket).length} items <span> · </span> nothing is ordered until you confirm</p>
    <div class="layout" style="margin-top:22px">
      <section class="panel">
        <div class="panel-head">
          <div>
            <h2>Items</h2>
            <span class="detail">Adjust quantities or remove an item</span>
          </div>
          <button class="outline" onclick="showPage('catalogue')">Continue shopping</button>
        </div>
        ${Object.entries(basket).map(([id, q]) => {
          const p = products.find(x => x.id === id);
          const problem = basketItemProblem(p, q);
          if (!p) return `
            <div class="line-item">
              <div><strong class="item-name">Unavailable product</strong><span class="item-detail">${escapeHtml(problem)}</span></div>
              <strong>${q} in basket</strong>
              <button class="outline" onclick="basketQty(${jsArg(id)},-${q})">Remove</button>
            </div>`;
          return `
            <div class="line-item">
              <div style="display:flex;align-items:center;gap:14px">
                ${p.image_url ? `<img src="${escapeHtml(p.image_url)}" alt="${escapeHtml(p.name)}" style="width:48px;height:48px;border-radius:10px;object-fit:cover;flex-shrink:0;box-shadow:0 2px 8px rgba(0,0,0,0.06)" />` : `<div style="width:48px;height:48px;border-radius:10px;background:#eef4ee;display:grid;place-items:center;font-size:22px">${escapeHtml(p.emoji || '🛒')}</div>`}
                <div>
                  <span class="item-name">${escapeHtml(p.name)}</span>
                  <span class="item-detail">${escapeHtml(p.detail || '')}</span>
                  ${problem ? `<span class="item-detail" style="color:var(--red)">${escapeHtml(problem)}</span>` : ''}
                </div>
              </div>
              <div class="stepper">
                <button onclick="basketQty(${jsArg(id)},-1)">−</button>
                <strong>${q}</strong>
                <button onclick="basketQty(${jsArg(id)},1)" ${problem ? 'disabled' : ''}>+</button>
              </div>
              <div class="item-price">
                ${money(p.price * q)}
                <button class="outline" style="display:block;padding:5px 8px;margin:6px 0 0 auto;font-size:10px" onclick="basketQty(${jsArg(id)},-${q})">Remove</button>
              </div>
            </div>
          `;
        }).join('')}
        <div class="review-block">
          <div class="small-label">Delivery schedule</div>
          <div class="choice-row">
            ${[['One-time', 'A single delivery'], ['Weekly', 'Weekly preference'], ['Bi-weekly', 'Every two weeks preference'], ['Monthly', 'Monthly preference']].map(([s, t]) => `
              <button class="choice ${schedule === s ? 'active' : ''}" onclick="setSchedule('${s}')">
                <strong>${s}</strong>
                <small>${t}</small>
              </button>
            `).join('')}
          </div>
        </div>
        <div class="callout">Each checkout creates one order. Automatic recurring orders and delivery cutoffs are not configured yet.</div>
      </section>
      <aside class="panel">
        <h2>Order total</h2>
        <p class="detail">Delivery to ${escapeHtml(currentUser?.delivery_area || 'Mirpur 10')}</p>
        ${totalsMarkup()}
        <button class="primary full" onclick="showPage('review')" ${basketHasUnavailableItems() || basketHasTooManyProducts() ? 'disabled' : ''}>Review order</button>
        ${basketHasUnavailableItems() ? '<p class="footnote" style="color:var(--red)">Remove or correct unavailable items before checkout.</p>' : ''}
        ${basketHasTooManyProducts() ? '<p class="footnote" style="color:var(--red)">A checkout can contain up to 50 different products. Remove some items to continue.</p>' : ''}
        <p class="footnote">Pay on delivery. No card or wallet checkout in this prototype.</p>
      </aside>
    </div>
    <section class="panel" style="margin-top:20px">
      <h2>Budget-based basket suggestion</h2>
      <p class="detail">Uses completed purchase history when available and only suggests products with verified stock. Without purchase history, products are listed by name. Your budget is a hard cap.</p>
      <label class="form-label" for="recommendation-budget">Budget (Tk)</label>
      <input id="recommendation-budget" class="form-input" type="number" min="1" max="10000000" value="${basketBudget}" />
      <button class="outline" style="margin-top:10px" onclick="requestBasketRecommendation()">Suggest a basket</button>
      ${basketRecommendation ? `
        <p class="item-detail">Suggested total: ${money(basketRecommendation.total)} · Remaining budget: ${money(basketRecommendation.remainingBudget)}</p>
        <ul class="review-list">${basketRecommendation.items.map(item => {
          const product = products.find(row => row.id === item.productId);
          return `<li><span>${escapeHtml(product ? product.name : item.productId)} × ${item.quantity}</span><strong>${money(item.unitPrice * item.quantity)}</strong></li>`;
        }).join('')}</ul>
        <button class="primary" style="margin-top:10px" onclick="applyBasketRecommendation()">Use suggested basket</button>
      ` : ''}
    </section>
  `;
}

function totalsMarkup() {
  return `
    <div class="totals">
      <div class="total-row"><span>Subtotal</span><span>${money(subtotal())}</span></div>
      <div class="total-row"><span>Delivery (${escapeHtml(currentUser?.delivery_area || 'Mirpur 10')})</span><span>${money(delivery())}</span></div>
      <div class="total-row"><span>Discount</span><span>${money(0)}</span></div>
      <div class="total-row grand"><span>Total</span><span>${money(total())}</span></div>
    </div>
  `;
}

function renderReview() {
  if (basketHasTooManyProducts()) {
    notify('A checkout can contain up to 50 different products. Remove some items to continue.');
    return renderBasket();
  }
  if (basketHasUnavailableItems()) {
    notify('Some basket items are unavailable or exceed verified stock. Please review your basket.');
    return renderBasket();
  }
  app.innerHTML = `
    <p class="crumb"><button class="outline" onclick="showPage('basket')">← Back to basket</button></p>
    <div class="eyebrow">One last check before we confirm</div>
    <h1 class="page-title">Review and confirm</h1>
    <p class="subhead">Check the basket, the address, and the schedule. You can still go back.</p>
    <div class="layout" style="margin-top:22px">
      <section class="panel">
        <h2>Order summary</h2>
        <ul class="review-list">
          ${Object.entries(basket).map(([id, q]) => {
            const p = products.find(x => x.id === id);
            return `<li><span>${escapeHtml(p.name)}, ${escapeHtml(p.detail)}<br><span class="item-detail">× ${escapeHtml(q)}</span></span><strong>${money(p.price * q)}</strong></li>`;
          }).join('')}
        </ul>
        <div class="review-block">
          <div class="small-label">Deliver to</div>
          <strong id="review-user-name">${currentUser ? escapeHtml(currentUser.full_name) : 'Guest (Sign in to complete order)'}</strong><br>
          <span id="review-user-address">${currentUser ? escapeHtml(currentUser.delivery_address) : 'Please sign in or register to specify address'}</span>
        </div>
        <div class="review-block">
          <div class="small-label">Schedule</div>
          <strong>${schedule}</strong>
          <div class="item-detail">This checkout creates one order. Automatic future orders and cutoff handling are not configured.</div>
        </div>
        <div class="review-block">
          <div class="small-label">Payment</div>
          <strong>Pay on delivery</strong>
          <div class="item-detail">Cash when the order arrives. Card and mobile-wallet checkout are not part of this version.</div>
        </div>
      </section>
      <aside class="panel">
        <h2>Payment summary</h2>
        ${totalsMarkup()}
        <button class="primary full" onclick="confirmOrder()">Confirm order</button>
        <p class="footnote">Confirming issues one order ID. Repeating the same submission does not create a second order.</p>
      </aside>
    </div>
  `;
}

async function confirmOrder() {
  if (!isLoggedIn || !currentUser) {
    notify('Please sign in or register to place your subscription order.');
    authMode = 'signup';
    showPage('account');
    return;
  }

  if (!Object.keys(basket).length) return notify('Your basket is empty.');
  if (basketHasTooManyProducts()) {
    notify('A checkout can contain up to 50 different products. Remove some items to continue.');
    showPage('basket');
    return;
  }
  if (basketHasUnavailableItems()) {
    notify('Some basket items are unavailable or exceed verified stock. Please review your basket.');
    showPage('basket');
    return;
  }
  const orderItems = Object.entries(basket).map(([id, q]) => {
    const p = products.find(x => x.id === id);
    return { id, name: p.name, detail: p.detail, quantity: q, price: p.price };
  });

  if (recruiterDemoMode) { const demoId='DEMO-'+Date.now().toString().slice(-7); lastOrder={id:demoId,date:new Date().toLocaleString(),status:'Received',schedule,total:total(),items:Object.fromEntries(Object.entries(basket)),rawItems:orderItems.map(item=>({productName:item.name,detail:item.detail,quantity:item.quantity}))}; demoOrderHistory.unshift({id:demoId,date:lastOrder.date,status:'Received',total:lastOrder.total}); userEarlierOrders=demoOrderHistory; basket={}; orderIdempotencyKey=null; renderOrders(); notify('Demo order created locally. No live order was submitted.'); return; }

  const orderPayload = {
    idempotencyKey: orderIdempotencyKey || (orderIdempotencyKey = crypto.randomUUID()),
    user_id: currentUser.id,
    customer_name: currentUser.full_name,
    delivery_address: currentUser.delivery_address,
    delivery_area: currentUser.delivery_area || 'Mirpur 10',
    schedule,
    subtotal: subtotal(),
    delivery_fee: delivery(),
    total_amount: total(),
    items: orderItems
  };

  try {
    const res = await apiFetch(`${API_BASE_URL}/api/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(orderPayload)
    });
    const data = await readApiResponse(res);

    // Keep the key for failed requests so a retry cannot create a duplicate.
    // Start a fresh key after a confirmed order so the next checkout is new.
    orderIdempotencyKey = null;
    basket = {};
    cyclePaused = false;
    await loadUserOrdersFromMySQL();
    notify(`Order ${data.order.id} placed.`);
    showPage('orders');
  } catch (err) {
    notify(`Order was not placed: ${err.message}`);
  }
}

function renderOrders() {
  if (!lastOrder) {
    app.innerHTML = `
      <div class="eyebrow">Your account · orders</div>
      <h1 class="page-title">Your orders</h1>
      <p class="subhead">Signed in as <span>${currentUser ? escapeHtml(currentUser.full_name) : 'Subscriber'}</span></p>
      <div class="panel empty" style="margin-top:22px">
        <div class="product-visual">📦</div>
        <h2>No active orders yet</h2>
        <p>Explore the catalogue and subscribe to your weekly pantry box.</p>
        <button class="primary" onclick="showPage('catalogue')">Browse catalogue</button>
      </div>
    `;
    return;
  }

  const entries = Object.entries(lastOrder.items || {});
  const steps = lastOrder.status === 'Failed'
    ? ['Received', 'Confirmed', 'Preparing', 'Dispatched', 'Failed']
    : ['Received', 'Confirmed', 'Preparing', 'Dispatched', 'Delivered'];
  const statusIdx = steps.indexOf(lastOrder.status);
  const activeIdx = statusIdx >= 0 ? statusIdx : 0;

  let itemsHtml = '';
  if (lastOrder.rawItems && lastOrder.rawItems.length) {
    itemsHtml = lastOrder.rawItems.map(it => {
      const name = it.productName || it.product_name || it.name || it.productId || it.product_id;
      const detail = it.detail ? it.detail : '';
      return `${escapeHtml(name)}${detail ? ', ' + escapeHtml(detail) : ''} × ${escapeHtml(it.quantity)}`;
    }).join('<br>');
  } else if (entries.length) {
    itemsHtml = entries.map(([id, q]) => {
      const prod = products.find(p => p.id === id);
      return prod ? `${escapeHtml(prod.name)}, ${escapeHtml(prod.detail)} × ${escapeHtml(q)}` : `Item #${escapeHtml(id)} × ${escapeHtml(q)}`;
    }).join('<br>');
  } else {
    itemsHtml = 'Items for the next cycle will appear here.';
  }

  const earlierList = userEarlierOrders;

  app.innerHTML = `
    <div class="eyebrow">Your account · order history</div>
    <div style="display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:12px">
      <div>
        <h1 class="page-title">Your orders</h1>
        <p class="subhead">Signed in as <span id="orders-user-name">${currentUser ? escapeHtml(currentUser.full_name) : 'Guest'}</span> <span> · </span> Delivery status is refreshed from your order history when this page loads.</p>
      </div>
      ${recruiterDemoMode ? '<span class="tag ok">Local demo order · not submitted</span>' : '<button class="outline" onclick="loadUserOrdersFromMySQL().then(() => renderOrders())">⟳ Refresh Orders</button>'}
    </div>
    <section class="order-card" style="margin-top:22px">
      <header>
        <div>
          <strong>${escapeHtml(lastOrder.id)}</strong>
          <div class="order-meta">Placed ${escapeHtml(lastOrder.date)}</div>
        </div>
        <span class="status">${escapeHtml(lastOrder.status)}</span>
      </header>
      ${lastOrder.status === 'Cancelled'
        ? '<div class="callout">This order was cancelled. It will not be delivered.</div>'
        : `<div class="timeline">
            ${steps.map((s, i) => `
              <div class="step ${i <= activeIdx ? 'done' : ''}">
                <span class="dot"></span>${s}
              </div>
            `).join('')}
          </div>`}
      <div class="small-label">In this delivery</div>
      <div class="detail">
        ${itemsHtml}
      </div>
      ${lastOrder.status === 'Failed' ? `<div class="callout" style="margin-top:14px">Delivery failed: ${escapeHtml(lastOrder.outcomeNote || 'Please contact the store for details.')}</div>` : ''}
      <div class="order-meta" style="margin-top:14px">
        ${escapeHtml(lastOrder.schedule)} · <span id="orders-user-address">${currentUser ? escapeHtml(currentUser.delivery_address) : 'Delivery address'}</span> · ${money(lastOrder.total)} · pay on delivery
      </div>
      <div class="callout">${recruiterDemoMode ? 'Recruiter demo: this order is stored only in this browser session. No stock, customer, or Firestore records are changed.' : 'This checkout creates one order. The selected schedule is a delivery preference; automatic recurring orders and cutoff enforcement are not active.'}</div>
    </section>
    <div class="section-bar">
      <div>
        <h2>Earlier orders</h2>
        <span class="detail">Order status is loaded from your account history.</span>
      </div>
    </div>
    <div class="grid" style="grid-template-columns:repeat(3,minmax(0,1fr))">
      ${earlierList.map(ord => `
        <div class="panel">
          <strong>${escapeHtml(ord.id)}</strong>
          <p class="detail">${escapeHtml(ord.date)}</p>
          <span class="tag ${ord.c || (ord.status === 'Delivered' ? 'good' : (ord.status === 'Failed' || ord.status === 'Cancelled') ? 'warn' : '')}">${escapeHtml(ord.status)}</span>
          ${ord.status === 'Failed' ? `<p class="item-detail">Delivery failed: ${escapeHtml(ord.outcomeNote || 'Contact the store for details.')}</p>` : ''}
          ${ord.total ? `<p class="item-detail">${money(ord.total)}</p>` : ''}
        </div>
      `).join('')}
    </div>
  `;
}

// ----------------------------------------------------------------------------
// 9. PROFILE & AUTHENTICATION VIEW (DOM Hooks, Live REST API, Edit Form)
// ----------------------------------------------------------------------------

function renderAccount() {
  if (!isLoggedIn || !currentUser) {
    if (authMode === 'signup') {
      renderSignupView();
    } else {
      renderLoginView();
    }
    return;
  }

  const role = currentUser.role || 'customer';
  if (role === 'operations') {
    renderOperationsProfileView();
  } else if (role === 'delivery') {
    renderCourierProfileView();
  } else {
    renderSubscriberProfileView();
  }
}

function renderLoginView() {
  app.innerHTML = `
    <div class="eyebrow">Role-Based Stakeholder Authentication</div>
    <h1 class="page-title">Sign In to AgriBasket</h1>
    <p class="subhead">Enter your account credentials to access your stakeholder workspace.</p>
    
    <div class="layout" style="margin-top:22px">
      <section class="panel" style="max-width:560px">
        <div class="panel-head">
          <div>
            <h2>Stakeholder Sign In</h2>
            <span class="detail">Uses Firebase Authentication through the backend API.</span>
          </div>
        </div>

        <div class="auth-hero-banner">
          ${getAnimatedLogoSvg(58, 'loginHero')}
          <div style="font-weight:900;font-size:20px;letter-spacing:-0.5px;color:var(--green-dark);margin-top:10px">AgriBasket Ecosystem</div>
          <div style="font-size:12px;color:var(--muted);margin-top:3px">Subscription Pantry & Farm Supply Chain · Firebase Authentication</div>
        </div>

        <form id="loginForm" onsubmit="handleLogin(event)">
          <div id="login-error" class="form-alert error" style="display:none"></div>

          <div class="form-group">
            <label class="form-label" for="login-email">Email Address *</label>
            <input type="email" id="login-email" class="form-input" placeholder="e.g. sadman@agribasket.com" required />
          </div>

          <div class="form-group">
            <label class="form-label" for="login-password">Password *</label>
            <input type="password" id="login-password" class="form-input" placeholder="••••••••" required />
          </div>

          <button type="submit" id="login-btn" class="primary full" style="margin-top:14px">Sign In to Dashboard</button>

          <p class="detail" style="text-align:center;margin-top:14px">
            Don't have an account yet? 
            <a href="#" style="color:var(--green);font-weight:700;text-decoration:none" onclick="authMode='signup';renderAccount();return false">Create / Register an Account</a>
          </p>
        </form>

      </section>

      <aside class="panel">
        <h2>Role-Based Access Control</h2>
        <p class="detail">Stakeholder Workspaces in AgriBasket</p>
        <div class="review-block">
          <div class="small-label">1. Subscriber / Customer</div>
          Browse pantry staples, assemble a basket, place orders, view delivery status, and pause or skip a cycle.
        </div>
        <div class="review-block">
          <div class="small-label">2. Operations & Procurement</div>
          Procurement forecasts, stock receipts, deliveries, and sales reports.
        </div>
        <div class="review-block" style="border-bottom:0">
          <div class="small-label">3. Delivery Courier Fleet</div>
          View delivery stops, addresses, and package counts; update a dispatched stop as delivered or failed.
        </div>
      </aside>
    </div>
  `;
}

function renderSignupView() {
  app.innerHTML = `
    <div class="eyebrow">Account Registration</div>
    <h1 class="page-title">Register an AgriBasket Account</h1>
    <p class="subhead">Create a customer account protected by Firebase Authentication.</p>
    
    <div class="layout" style="margin-top:22px">
      <section class="panel" style="max-width:580px">
        <div class="panel-head">
          <div>
            <h2>Create New Account</h2>
            <span class="detail">Creates a Firebase Authentication account and a Firestore <code>users</code> profile</span>
          </div>
        </div>

        <div class="auth-hero-banner">
          ${getAnimatedLogoSvg(58, 'signupHero')}
          <div style="font-weight:900;font-size:20px;letter-spacing:-0.5px;color:var(--green-dark);margin-top:10px">Join AgriBasket Today</div>
          <div style="font-size:12px;color:var(--muted);margin-top:3px">Create your customer profile in Firebase.</div>
        </div>

        <form id="signupForm" onsubmit="handleSignup(event)">
          <div id="signup-error" class="form-alert error" style="display:none"></div>

          <div class="callout">Customer access is created at registration. Staff roles can only be assigned by an administrator.</div>

          <div class="form-row">
            <div class="form-group">
              <label class="form-label" for="signup-name">Full Name *</label>
              <input type="text" id="signup-name" class="form-input" placeholder="e.g. Ayesha Rahman" required />
            </div>
            <div class="form-group">
              <label class="form-label" for="signup-email">Email Address *</label>
              <input type="email" id="signup-email" class="form-input" placeholder="e.g. ayesha@gmail.com" required />
            </div>
          </div>

          <div class="form-row">
            <div class="form-group">
              <label class="form-label" for="signup-password">Password *</label>
              <input type="password" id="signup-password" class="form-input" placeholder="At least 8 characters" minlength="8" required />
            </div>
            <div class="form-group">
              <label class="form-label" for="signup-phone">Phone Number *</label>
              <input type="text" id="signup-phone" class="form-input" placeholder="017xxxxxxxx" required />
            </div>
          </div>

          <!-- Subscriber-specific Fields -->
          <div id="subscriber-specific-fields">
            <div class="form-row">
              <div class="form-group">
                <label class="form-label" for="signup-plan">Pantry Box Preference *</label>
                <select id="signup-plan" class="form-input">
                  <option value="Family Essentials Pantry Box">Family Essentials Pantry Box</option>
                  <option value="Student Quick-Prep Box">Student Quick-Prep Box</option>
                  <option value="Premium Organic Grain Box">Premium Organic Grain Box</option>
                  <option value="Bulk Monthly Staples Box">Bulk Monthly Staples Box</option>
                </select>
              </div>
              <div class="form-group">
                <label class="form-label" for="signup-schedule">Delivery Schedule</label>
                <select id="signup-schedule" class="form-input">
                  <option value="Weekly">Weekly</option>
                  <option value="Bi-weekly">Bi-weekly</option>
                  <option value="Monthly">Monthly</option>
                </select>
              </div>
            </div>
          </div>

          <div class="form-row">
            <div class="form-group">
              <label class="form-label" for="signup-area">Assigned Cluster / Area</label>
              <select id="signup-area" class="form-input">
                <option value="Mirpur 10">Mirpur 10</option>
                <option value="Mirpur 11">Mirpur 11</option>
                <option value="Dhanmondi">Dhanmondi</option>
                <option value="Gulshan">Gulshan</option>
                <option value="Uttara">Uttara</option>
              </select>
            </div>
            <div class="form-group">
              <label class="form-label" id="signup-address-label" for="signup-address">Delivery Address *</label>
              <input type="text" id="signup-address" class="form-input" placeholder="House 12, Road 5, Mirpur 10" required />
            </div>
          </div>

          <button type="submit" id="signup-btn" class="primary full" style="margin-top:10px">Complete Registration</button>

          <p class="detail" style="text-align:center;margin-top:14px">
            Already have an account? 
            <a href="#" style="color:var(--green);font-weight:700;text-decoration:none" onclick="authMode='login';renderAccount();return false">Back to Sign In</a>
          </p>
        </form>
      </section>

      <aside class="panel">
        <h2>Secure account flow</h2>
        <p class="detail">End-to-End Registration Architecture</p>
        <div class="review-block">
          <div class="small-label">Step 1: Customer account</div>
          Registration creates customer accounts only; staff access is provisioned separately.
        </div>
        <div class="review-block">
          <div class="small-label">Step 2: Firebase Authentication</div>
          Firebase securely handles account credentials; Firestore stores the profile.
        </div>
        <div class="review-block" style="border-bottom:0">
          <div class="small-label">Step 3: Customer access</div>
          Sign in to browse the catalogue, manage your profile, and place orders. Staff access is assigned separately.
        </div>
      </aside>
    </div>
  `;
}

function renderSubscriberProfileView() {
  app.innerHTML = `
    <div class="eyebrow">Subscriber Profile & Management</div>
    <h1 class="page-title">Profile & Subscription</h1>
    <p class="subhead">Contact, subscription, and delivery details stored in Firestore.</p>

    <div class="layout" style="margin-top:22px">
      <div style="display:flex;flex-direction:column;gap:24px">
        <!-- 1. USER PROFILE DISPLAY CARD -->
        <section class="panel" id="subscriber-profile-card">
          <div class="panel-head">
            <div>
              <h2>Subscriber Information</h2>
              <span class="detail">Loaded from Firestore via the authenticated API (<span id="profile-id-tag">Subscriber #${currentUser.id}</span>)</span>
            </div>
            <span class="status" id="profile-status">${escapeHtml(currentUser.status || 'Active')}</span>
          </div>

          <div class="review-block">
            <div class="small-label">Subscriber Name</div>
            <strong id="profile-name">${escapeHtml(currentUser.full_name)}</strong>
          </div>

          <div class="review-block">
            <div class="small-label">Email Address</div>
            <strong id="profile-email">${escapeHtml(currentUser.email)}</strong>
          </div>

          <div class="review-block">
            <div class="small-label">Phone Number</div>
            <strong id="profile-phone">${escapeHtml(currentUser.phone)}</strong>
          </div>

          <div class="review-block">
            <div class="small-label">Subscription Plan / Box Type</div>
            <strong id="profile-plan">${escapeHtml(currentUser.subscription_plan)}</strong>
          </div>

          <div class="review-block">
            <div class="small-label">Delivery Schedule</div>
            <strong id="profile-schedule">${escapeHtml(currentUser.delivery_schedule)}</strong>
          </div>

          <div class="review-block">
            <div class="small-label">Delivery Address</div>
            <strong id="profile-address">${escapeHtml(currentUser.delivery_address)}</strong>
          </div>

          <div class="review-block">
            <div class="small-label">Delivery Area / Cluster</div>
            <strong id="profile-area">${escapeHtml(currentUser.delivery_area)}</strong>
          </div>

          <div class="review-block">
            <div class="small-label">Next Scheduled Delivery</div>
            <strong id="profile-next-delivery">${escapeHtml(currentUser.next_delivery_date)}</strong>
          </div>

          <div class="review-block" style="border-bottom:0">
            <div class="small-label">Order Cutoff Time</div>
            <strong id="profile-cutoff">${escapeHtml(currentUser.order_cutoff || 'Not configured')}</strong>
          </div>
        </section>

        <!-- 2. EDIT PROFILE & SUBSCRIPTION FORM -->
        <section class="panel" id="edit-profile-section">
          <div class="panel-head">
            <div>
              <h2>Edit Profile / Subscription</h2>
              <span class="detail">Send updates to your authenticated profile.</span>
            </div>
          </div>

          <form id="editProfileForm" onsubmit="handleProfileUpdate(event)">
            <div id="edit-form-alert" class="form-alert" style="display:none"></div>

            <div class="form-row">
              <div class="form-group">
                <label class="form-label" for="edit-name">Subscriber Name *</label>
                <input type="text" id="edit-name" class="form-input" value="${escapeHtml(currentUser.full_name)}" required />
              </div>

              <div class="form-group">
                <label class="form-label" for="edit-email">Email Address *</label>
                <input type="email" id="edit-email" class="form-input" value="${escapeHtml(currentUser.email)}" required />
              </div>
            </div>

            <div class="form-row">
              <div class="form-group">
                <label class="form-label" for="edit-phone">Phone Number *</label>
                <input type="text" id="edit-phone" class="form-input" value="${escapeHtml(currentUser.phone)}" required />
              </div>

              <div class="form-group">
                <label class="form-label" for="edit-plan">Pantry Box Preference *</label>
                <select id="edit-plan" class="form-input">
                  <option value="Family Essentials Pantry Box" ${currentUser.subscription_plan === 'Family Essentials Pantry Box' ? 'selected' : ''}>Family Essentials Pantry Box</option>
                  <option value="Student Quick-Prep Box" ${currentUser.subscription_plan === 'Student Quick-Prep Box' ? 'selected' : ''}>Student Quick-Prep Box</option>
                  <option value="Premium Organic Grain Box" ${currentUser.subscription_plan === 'Premium Organic Grain Box' ? 'selected' : ''}>Premium Organic Grain Box</option>
                  <option value="Bulk Monthly Staples Box" ${currentUser.subscription_plan === 'Bulk Monthly Staples Box' ? 'selected' : ''}>Bulk Monthly Staples Box</option>
                </select>
              </div>
            </div>

            <div class="form-row">
              <div class="form-group">
                <label class="form-label" for="edit-schedule">Delivery Schedule</label>
                <select id="edit-schedule" class="form-input">
                  <option value="Weekly" ${currentUser.delivery_schedule === 'Weekly' ? 'selected' : ''}>Weekly</option>
                  <option value="Bi-weekly" ${currentUser.delivery_schedule === 'Bi-weekly' ? 'selected' : ''}>Bi-weekly</option>
                  <option value="Monthly" ${currentUser.delivery_schedule === 'Monthly' ? 'selected' : ''}>Monthly</option>
                </select>
              </div>

              <div class="form-group">
                <label class="form-label" for="edit-area">Delivery Area / Cluster</label>
                <select id="edit-area" class="form-input">
                  <option value="Mirpur 10" ${currentUser.delivery_area === 'Mirpur 10' ? 'selected' : ''}>Mirpur 10</option>
                  <option value="Mirpur 11" ${currentUser.delivery_area === 'Mirpur 11' ? 'selected' : ''}>Mirpur 11</option>
                  <option value="Dhanmondi" ${currentUser.delivery_area === 'Dhanmondi' ? 'selected' : ''}>Dhanmondi</option>
                  <option value="Gulshan" ${currentUser.delivery_area === 'Gulshan' ? 'selected' : ''}>Gulshan</option>
                  <option value="Uttara" ${currentUser.delivery_area === 'Uttara' ? 'selected' : ''}>Uttara</option>
                </select>
              </div>
            </div>

            <div class="form-group">
              <label class="form-label" for="edit-address">Delivery Address *</label>
              <input type="text" id="edit-address" class="form-input" value="${escapeHtml(currentUser.delivery_address)}" required />
            </div>

            <div class="form-group">
              <label class="form-label" for="edit-password">New Password (optional)</label>
              <input type="password" id="edit-password" class="form-input" minlength="8" maxlength="128" autocomplete="new-password" placeholder="Leave blank to keep current" />
            </div>
            <p class="footnote">Delivery dates and cutoff times are managed by the store and are not available yet.</p>

            <div style="display:flex;gap:10px;margin-top:16px;flex-wrap:wrap">
              <button type="submit" id="save-profile-btn" class="primary">Save Changes to Database</button>
              <button type="button" class="outline" onclick="injectProfileIntoDOM(currentUser)">Reset Form</button>
            </div>
          </form>
        </section>
      </div>

      <!-- SIDEBAR CONTROLS -->
      <aside class="panel">
        <h2>Subscriber Controls</h2>
        <p class="detail">Manage session & account</p>

        <div class="review-block">
          <div class="small-label">Active Account</div>
          <strong id="sidebar-name">${escapeHtml(currentUser.full_name)}</strong><br>
          <span class="detail" id="sidebar-email">${escapeHtml(currentUser.email)}</span>
        </div>

        <div class="review-block">
          <div class="small-label">Account Role</div>
          <span class="tag ok">Subscriber</span>
        </div>

        <div class="review-block">
          <div class="small-label">REST API Status</div>
          <span class="api-badge online">● Firebase-backed API</span>
        </div>

        <button class="outline full" style="margin-top:16px" onclick="handleLogout()">Sign Out</button>
      </aside>
    </div>
  `;
}

function renderOperationsProfileView() {
  app.innerHTML = `
    <div class="eyebrow">Operations account</div>
    <h1 class="page-title">Manager Profile</h1>
    <p class="subhead">View your staff account details and sign out.</p>

    <div class="layout" style="margin-top:22px">
      <div style="display:flex;flex-direction:column;gap:24px">
        <section class="panel">
          <div class="panel-head">
            <div>
              <h2>Staff Information</h2>
              <span class="detail">Operations Manager Account (ID #${currentUser.id})</span>
            </div>
            <span class="status">Operations Staff</span>
          </div>

          <div class="review-block">
            <div class="small-label">Manager Name</div>
            <strong>${escapeHtml(currentUser.full_name)}</strong>
          </div>

          <div class="review-block">
            <div class="small-label">Official Email</div>
            <strong>${escapeHtml(currentUser.email)}</strong>
          </div>

          <div class="review-block">
            <div class="small-label">Contact Phone</div>
            <strong>${escapeHtml(currentUser.phone)}</strong>
          </div>

          <div class="review-block">
            <div class="small-label">Assigned Distribution Cluster</div>
            <strong>${escapeHtml(currentUser.delivery_area || 'Mirpur 10')} Cluster HQ</strong>
          </div>

          <div class="review-block">
            <div class="small-label">Hub / Facility Location</div>
            <strong>${escapeHtml(currentUser.delivery_address || 'Central Distribution Hub, Mirpur 10')}</strong>
          </div>

          <div class="review-block" style="border-bottom:0">
            <div class="small-label">Assigned Responsibilities</div>
            <div class="detail" style="line-height:1.6">
              ✔ Four-week demand estimates when sufficient order history exists<br>
              ✔ Procurement recommendations requiring administrator approval<br>
              ✔ Stock receipt logging and numeric stock updates where counts are configured<br>
              ✔ Delivery stop updates grouped by area (not road-optimized routes)
            </div>
          </div>
        </section>

        <section class="panel">
          <div class="panel-head">
            <div>
              <h2>Quick Workspace Navigation</h2>
              <span class="detail">Direct shortcuts to manager operational modules</span>
            </div>
          </div>
          <div style="display:flex;gap:12px;flex-wrap:wrap">
            <button class="primary" onclick="showPage('procurement')">Go to Procurement Hub</button>
            <button class="outline" onclick="showPage('deliveries')">View Delivery Operations</button>
            <button class="outline" onclick="showPage('sales')">Open Sales Reports</button>
          </div>
        </section>

        <!-- Edit Profile / Password -->
        <section class="panel">
          <div class="panel-head">
            <div>
              <h2>Update Account Details</h2>
              <span class="detail">Save updates to your authenticated profile.</span>
            </div>
          </div>

          <form id="editProfileForm" onsubmit="handleProfileUpdate(event)">
            <div id="edit-form-alert" class="form-alert" style="display:none"></div>

            <div class="form-row">
              <div class="form-group">
                <label class="form-label" for="edit-name">Manager Name *</label>
                <input type="text" id="edit-name" class="form-input" value="${escapeHtml(currentUser.full_name)}" required />
              </div>
              <div class="form-group">
                <label class="form-label" for="edit-email">Official Email *</label>
                <input type="email" id="edit-email" class="form-input" value="${escapeHtml(currentUser.email)}" required />
              </div>
            </div>

            <div class="form-row">
              <div class="form-group">
                <label class="form-label" for="edit-phone">Contact Phone *</label>
                <input type="text" id="edit-phone" class="form-input" value="${escapeHtml(currentUser.phone)}" required />
              </div>
              <div class="form-group">
                <label class="form-label" for="edit-password">Change Password (optional)</label>
                <input type="password" id="edit-password" class="form-input" placeholder="Leave blank to keep current" />
              </div>
            </div>

            <input type="hidden" id="edit-address" value="${escapeHtml(currentUser.delivery_address || 'AgriBasket Central Hub')}" />
            <input type="hidden" id="edit-area" value="${escapeHtml(currentUser.delivery_area || 'Mirpur 10')}" />
            <input type="hidden" id="edit-plan" value="${escapeHtml(currentUser.subscription_plan || 'Operations Management')}" />
            <input type="hidden" id="edit-schedule" value="Daily" />

            <div style="display:flex;gap:10px;margin-top:16px">
              <button type="submit" id="save-profile-btn" class="primary">Save Changes to Database</button>
            </div>
          </form>
        </section>
      </div>

      <aside class="panel">
        <h2>Manager Controls</h2>
        <p class="detail">Active session & security</p>

        <div class="review-block">
          <div class="small-label">Signed In As</div>
          <strong>${escapeHtml(currentUser.full_name)}</strong><br>
          <span class="detail">${escapeHtml(currentUser.email)}</span>
        </div>

        <div class="review-block">
          <div class="small-label">Role Privilege</div>
          <span class="tag ok">Operations Manager</span>
        </div>

        <div class="review-block">
          <div class="small-label">Account Authentication</div>
          <span class="api-badge online">● Firebase-authenticated session</span>
        </div>

        <button class="outline full" style="margin-top:16px" onclick="handleLogout()">Sign Out</button>
      </aside>
    </div>
  `;
}

function renderCourierProfileView() {
  app.innerHTML = `
    <div class="eyebrow">Delivery Fleet Workspace</div>
    <h1 class="page-title">Courier Profile & Fleet Controls</h1>
    <p class="subhead">Courier profile and assigned delivery routes loaded from Firestore.</p>

    <div class="layout" style="margin-top:22px">
      <div style="display:flex;flex-direction:column;gap:24px">
        <section class="panel">
          <div class="panel-head">
            <div>
              <h2>Courier Information</h2>
              <span class="detail">Fleet Staff Account (ID #${currentUser.id})</span>
            </div>
            <span class="status">Active Courier</span>
          </div>

          <div class="review-block">
            <div class="small-label">Courier Name</div>
            <strong>${escapeHtml(currentUser.full_name)}</strong>
          </div>

          <div class="review-block">
            <div class="small-label">Courier Email</div>
            <strong>${escapeHtml(currentUser.email)}</strong>
          </div>

          <div class="review-block">
            <div class="small-label">Contact Phone</div>
            <strong>${escapeHtml(currentUser.phone)}</strong>
          </div>

          <div class="review-block">
            <div class="small-label">Delivery areas</div>
            <strong>Only delivery stops assigned to your courier account appear in this workspace.</strong>
          </div>

          <div class="review-block">
            <div class="small-label">Profile address</div>
            <strong>${escapeHtml(currentUser.delivery_address || 'Distribution Fleet Depot, Mirpur 11')}</strong>
          </div>

          <div class="review-block" style="border-bottom:0">
            <div class="small-label">Assigned Courier Duties</div>
            <div class="detail" style="line-height:1.6">
              ✔ View delivery stops available to the delivery role<br>
              ✔ Save a delivered or failed outcome to Firestore<br>
              ✔ Add an actual failure reason when marking a stop failed<br>
              ✔ No location tracking or proof-of-delivery verification
            </div>
          </div>
        </section>

        <section class="panel">
          <div class="panel-head">
            <div>
              <h2>Active Stops</h2>
              <span class="detail">Review your assigned stops for today's delivery cycle</span>
            </div>
          </div>
          <button class="primary" onclick="showPage('deliveries')">Open My Delivery Stops</button>
        </section>

        <!-- Edit Profile / Password -->
        <section class="panel">
          <div class="panel-head">
            <div>
              <h2>Update Courier Contact / Password</h2>
              <span class="detail">Save updates to your authenticated profile.</span>
            </div>
          </div>

          <form id="editProfileForm" onsubmit="handleProfileUpdate(event)">
            <div id="edit-form-alert" class="form-alert" style="display:none"></div>

            <div class="form-row">
              <div class="form-group">
                <label class="form-label" for="edit-name">Courier Name *</label>
                <input type="text" id="edit-name" class="form-input" value="${escapeHtml(currentUser.full_name)}" required />
              </div>
              <div class="form-group">
                <label class="form-label" for="edit-phone">Contact Phone *</label>
                <input type="text" id="edit-phone" class="form-input" value="${escapeHtml(currentUser.phone)}" required />
              </div>
            </div>

            <div class="form-row">
              <div class="form-group">
                <label class="form-label" for="edit-email">Email Address *</label>
                <input type="email" id="edit-email" class="form-input" value="${escapeHtml(currentUser.email)}" required />
              </div>
              <div class="form-group">
                <label class="form-label" for="edit-password">Change Password (optional)</label>
                <input type="password" id="edit-password" class="form-input" placeholder="Leave blank to keep current" />
              </div>
            </div>

            <input type="hidden" id="edit-address" value="${escapeHtml(currentUser.delivery_address || 'Distribution Fleet Depot, Mirpur 11')}" />
            <input type="hidden" id="edit-area" value="${escapeHtml(currentUser.delivery_area || 'Mirpur 11')}" />
            <input type="hidden" id="edit-plan" value="Fleet Dispatch" />
            <input type="hidden" id="edit-schedule" value="Daily" />

            <div style="display:flex;gap:10px;margin-top:16px">
              <button type="submit" id="save-profile-btn" class="primary">Save Changes to Database</button>
            </div>
          </form>
        </section>
      </div>

      <aside class="panel">
        <h2>Courier Controls</h2>
        <p class="detail">Active session & dispatch</p>

        <div class="review-block">
          <div class="small-label">Signed In As</div>
          <strong>${escapeHtml(currentUser.full_name)}</strong><br>
          <span class="detail">${escapeHtml(currentUser.email)}</span>
        </div>

        <div class="review-block">
          <div class="small-label">Role Privilege</div>
          <span class="tag ok">Delivery Courier</span>
        </div>

        <div class="review-block">
          <div class="small-label">Delivery Access</div>
          <span class="api-badge online">● Role-restricted workspace</span>
        </div>

        <button class="outline full" style="margin-top:16px" onclick="handleLogout()">Sign Out</button>
      </aside>
    </div>
  `;
}

// Operations Views (Unchanged for compatibility)
// ----------------------------------------------------------------------------
// FULL-STACK STAKEHOLDER FUNCTIONS (Operations & Courier)
// ----------------------------------------------------------------------------
let liveDeliveries = [];
let deliveryStaff = [];
let allCustomerOrders = [];
let procurementNeeds = [];
let stockReceipts = [];
let inventorySummary = null;
let salesReport = null;
let assistantReply = null;
let assistantConversation = [];
let basketRecommendation = null;
let deliveryGroups = null;
let basketBudget = 5000;
let orderIdempotencyKey = null;

async function loadProductsFromMySQL() {
  try {
    const res = await apiFetch(`${API_BASE_URL}/api/products`);
    const data = await readApiResponse(res);
    if (Array.isArray(data.data)) products = data.data;
    if (recruiterDemoMode) products=products.map(product=>({...product,active:product.active!==false,stockQuantity:Number.isSafeInteger(product.stockQuantity)&&product.stockQuantity>0?product.stockQuantity:12,stock:product.stock==='Unavailable'?'In stock':(product.stock||'In stock')}));
    if (page === 'catalogue') renderCatalogue();
  } catch (err) {
    products = [];
    console.error('Products could not be loaded:', err.message);
    if (isLoggedIn) notify(`Products could not be loaded: ${err.message}`);
    if (page === 'catalogue') renderCatalogue();
  }
}

async function loadDeliveriesFromMySQL() {
  try {
    const res = await apiFetch(`${API_BASE_URL}/api/deliveries`);
    const data = await readApiResponse(res);
    liveDeliveries = Array.isArray(data.data) ? data.data : [];
  } catch (err) {
    liveDeliveries = [];
    if (currentUser && ['operations', 'delivery'].includes(currentUser.role)) {
      console.error('Deliveries could not be loaded:', err.message);
      notify(`Deliveries could not be loaded: ${err.message}`);
    }
    return;
  }

  if (currentUser?.role === 'operations') {
    try {
      const staffResponse = await apiFetch(`${API_BASE_URL}/api/staff/delivery`);
      const staffData = await readApiResponse(staffResponse);
      deliveryStaff = Array.isArray(staffData.data) ? staffData.data : [];
    } catch (err) {
      deliveryStaff = [];
      console.error('Courier assignment options could not be loaded:', err.message);
      notify(`Deliveries loaded, but courier choices could not be loaded: ${err.message}`);
    }
  } else {
    deliveryStaff = [];
  }
}

async function retryFailedDelivery(id) {
  if (!confirm('Requeue this failed order for another delivery attempt? Stock will not be deducted again.')) return;
  try {
    const response = await apiFetch(`${API_BASE_URL}/api/deliveries/${encodeURIComponent(id)}/retry`, {
      method: 'POST'
    });
    await readApiResponse(response);
    notify('Delivery requeued. Assign a courier before dispatching it again.');
    await Promise.all([loadDeliveriesFromMySQL(), loadOrdersForOperations()]);
    renderDeliveries();
    renderProcurement();
  } catch (err) {
    notify(`Could not retry delivery: ${err.message}`);
  }
}

async function assignDeliveryStop(id) {
  const select = document.getElementById(`delivery-courier-${id}`);
  const courierUid = select?.value;
  if (!courierUid) return notify('Select a delivery courier first.');
  try {
    const response = await apiFetch(`${API_BASE_URL}/api/deliveries/${encodeURIComponent(id)}/assignment`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ courierUid })
    });
    await readApiResponse(response);
    notify('Courier assigned to this delivery.');
    await loadDeliveriesFromMySQL();
    renderDeliveries();
  } catch (err) {
    notify(`Courier assignment failed: ${err.message}`);
  }
}

async function loadUserOrdersFromMySQL() {
  if (!currentUser || !currentUser.id) return;
  try {
    const res = await apiFetch(`${API_BASE_URL}/api/orders/user/${encodeURIComponent(currentUser.id)}`);
    const data = await readApiResponse(res);
    if (data.success && Array.isArray(data.data) && data.data.length > 0) {
      const orders = data.data;
      const latest = orders[0];

      const itemsMap = {};
      if (latest.items && latest.items.length) {
        latest.items.forEach(it => {
          itemsMap[it.productId || it.product_id || it.id] = it.quantity;
        });
      }

      const createdAt = latest.createdAt || latest.created_at;
      const formattedDate = createdAt
        ? new Date(createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
        : new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

      lastOrder = {
        id: latest.id,
        status: latest.status || 'Received',
        outcomeNote: latest.outcomeNote || '',
        cycleStatus: latest.cycleStatus || 'Active',
        date: formattedDate,
        items: itemsMap,
        rawItems: latest.items || [],
        schedule: latest.schedule || 'Weekly',
        total: latest.totalAmount ?? latest.total_amount
      };

      userEarlierOrders = orders.slice(1).map(ord => ({
        id: ord.id,
        date: new Date(ord.createdAt || ord.created_at || Date.now()).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) + ' · ' + (ord.schedule ? ord.schedule.toLowerCase() : 'weekly'),
        status: ord.status,
        outcomeNote: ord.outcomeNote || '',
        total: ord.totalAmount ?? ord.total_amount,
        c: ord.status === 'Delivered' ? 'good' : (ord.status === 'Failed' || ord.status === 'Cancelled') ? 'warn' : ''
      }));
    } else if (data.success && Array.isArray(data.data) && data.data.length === 0) {
      lastOrder = null;
      userEarlierOrders = [];
    }
  } catch (err) {
    console.error('User orders could not be fetched:', err.message);
    notify(`Orders could not be loaded: ${err.message}`);
  }
}

async function loadOrdersForOperations() {
  try {
    const res = await apiFetch(`${API_BASE_URL}/api/orders`);
    const data = await readApiResponse(res);
    if (data.success && data.data) {
      allCustomerOrders = data.data;
    }
  } catch (err) {
    allCustomerOrders = [];
    if (currentUser && currentUser.role === 'operations') {
      console.error('Orders could not be loaded:', err.message);
      notify(`Orders could not be loaded: ${err.message}`);
    }
  }
}

async function loadProcurementData() {
  try {
    const [needsResponse, receiptsResponse, inventoryResponse] = await Promise.all([
      apiFetch(`${API_BASE_URL}/api/ai/procurement`),
      apiFetch(`${API_BASE_URL}/api/procurement/receipts`),
      apiFetch(`${API_BASE_URL}/api/ai/inventory`)
    ]);
    const [needs, receipts, inventory] = await Promise.all([
      readApiResponse(needsResponse),
      readApiResponse(receiptsResponse),
      readApiResponse(inventoryResponse)
    ]);
    procurementNeeds = needs.data || [];
    stockReceipts = receipts.data || [];
    inventorySummary = inventory.data || null;
  } catch (err) {
    procurementNeeds = [];
    stockReceipts = [];
    inventorySummary = null;
    console.error('Procurement data could not be loaded:', err.message);
    if (currentUser && currentUser.role === 'operations') {
      notify(`Procurement data could not be loaded: ${err.message}`);
    }
  }
}

async function loadSalesReport() {
  try {
    const response = await apiFetch(`${API_BASE_URL}/api/reports/sales`);
    const result = await readApiResponse(response);
    salesReport = result.data;
  } catch (err) {
    salesReport = null;
    console.error('Sales report could not be loaded:', err.message);
    if (currentUser && currentUser.role === 'operations') {
      notify(`Sales report could not be loaded: ${err.message}`);
    }
  }
}

async function askBusinessAssistant(event) {
  if (event) event.preventDefault();
  const input = document.getElementById('business-question');
  const question = input ? input.value.trim() : '';
  if (!question) return notify('Enter a question first.');
  assistantConversation.push({ role: 'user', content: question });
  assistantConversation = assistantConversation.slice(-12);
  try {
    const response = await apiFetch(`${API_BASE_URL}/api/ai/business-assistant`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question, history: assistantConversation.slice(0, -1) })
    });
    assistantReply = await readApiResponse(response);
    assistantConversation.push({ role: 'assistant', content: assistantReply.answer });
    assistantConversation = assistantConversation.slice(-12);
    renderProcurement();
  } catch (err) {
    assistantConversation.pop();
    notify(`Assistant request failed: ${err.message}`);
  }
}

async function requestBasketRecommendation() {
  const budget = Number(document.getElementById('recommendation-budget')?.value);
  if (!Number.isFinite(budget) || budget <= 0) return notify('Enter a positive basket budget.');
  try {
    basketBudget = budget;
    const response = await apiFetch(`${API_BASE_URL}/api/ai/recommendations?budget=${encodeURIComponent(budget)}`);
    const result = await readApiResponse(response);
    basketRecommendation = result.data;
    renderBasket();
  } catch (err) {
    notify(`Basket suggestion failed: ${err.message}`);
  }
}

async function loadDeliveryGroups() {
  try {
    const response = await apiFetch(`${API_BASE_URL}/api/ai/delivery-groups`);
    const result = await readApiResponse(response);
    deliveryGroups = result.data;
    renderDeliveries();
  } catch (err) {
    notify(`Delivery grouping failed: ${err.message}`);
  }
}

async function updateOrderStatus(orderId, newStatus) {
  const existingOrder = allCustomerOrders.find(order => order.id === orderId);
  if (newStatus === 'Cancelled' && existingOrder?.status === 'Failed'
      && !confirm('Close this failed order only after the returned goods have been physically checked. The system will restore the ordered quantities to stock. Continue?')) return;
  try {
    const res = await apiFetch(`${API_BASE_URL}/api/orders/${encodeURIComponent(orderId)}/status`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: newStatus })
    });
    await readApiResponse(res);
    notify(`Order ${orderId} moved to ${newStatus}.`);
    await loadOrdersForOperations();
    renderProcurement();
  } catch (err) {
    notify(`Order status update failed: ${err.message}`);
  }
}

async function updateOrderCycle(status) {
  if (!lastOrder) return;
  try {
    const response = await apiFetch(`${API_BASE_URL}/api/orders/${encodeURIComponent(lastOrder.id)}/cycle`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status })
    });
    await readApiResponse(response);
    lastOrder.cycleStatus = status;
    cyclePaused = status === 'Paused';
    notify(status === 'Skipped' ? 'This order cycle was skipped.' : `Order cycle ${status.toLowerCase()}.`);
    renderOrders();
  } catch (err) {
    notify(`Order cycle update failed: ${err.message}`);
  }
}

async function saveStockReceipt() {
  const payload = {
    productId: document.getElementById('receipt-product')?.value || '',
    supplier_name: document.getElementById('receipt-supplier')?.value.trim() || '',
    received_units: Number(document.getElementById('receipt-received')?.value),
    accepted_units: Number(document.getElementById('receipt-accepted')?.value),
    rejected_units: Number(document.getElementById('receipt-rejected')?.value),
    unit_cost: Number(document.getElementById('receipt-unit-cost')?.value),
    rejection_reason: document.getElementById('receipt-reason')?.value.trim() || ''
  };
  if (!payload.productId || !payload.supplier_name || payload.supplier_name.length > 120
      || !Number.isSafeInteger(payload.received_units) || payload.received_units <= 0
      || !Number.isSafeInteger(payload.accepted_units) || payload.accepted_units < 0
      || !Number.isSafeInteger(payload.rejected_units) || payload.rejected_units < 0
      || payload.accepted_units + payload.rejected_units !== payload.received_units
      || !Number.isFinite(payload.unit_cost) || payload.unit_cost < 0 || payload.unit_cost > 10000000
      || payload.rejection_reason.length > 255) {
    return notify('Check supplier, whole-unit counts, unit cost, and rejection reason. Accepted plus rejected units must equal received units.');
  }
  const button = document.getElementById('receipt-submit');
  if (button) {
    button.disabled = true;
    button.textContent = 'Saving receipt...';
  }
  try {
    const res = await apiFetch(`${API_BASE_URL}/api/procurement/receipt`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const data = await readApiResponse(res);
    notify(`Stock receipt ${data.receiptId} saved.`);
    await loadProcurementData();
    renderProcurement();
  } catch (err) {
    notify(`Stock receipt failed: ${err.message}`);
  } finally {
    if (button) {
      button.disabled = false;
      button.textContent = 'Save stock receipt';
    }
  }
}

async function prepareProductImage(file) {
  if (!file) return null;
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    throw new Error('Choose a JPG, PNG, or WebP image.');
  }
  if (file.size > 15 * 1024 * 1024) {
    throw new Error('Choose an image smaller than 15 MB.');
  }

  const bitmap = await createImageBitmap(file);
  const maxSide = 1280;
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const context = canvas.getContext('2d');
  if (!context) {
    bitmap.close?.();
    throw new Error('This browser could not prepare the selected image.');
  }
  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close?.();

  const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.82));
  if (!blob || blob.size > 5 * 1024 * 1024) {
    throw new Error('The image could not be compressed below 5 MB. Choose another photo.');
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('Could not read the selected image.'));
    reader.readAsDataURL(blob);
  });
}

async function previewProductImage(input, previewId) {
  const preview = document.getElementById(previewId);
  const file = input.files?.[0];
  if (!file) {
    input._imagePromise = null;
    if (preview) {
      preview.removeAttribute('src');
      preview.hidden = true;
    }
    return;
  }

  if (preview) preview.hidden = false;
  input._imagePromise = prepareProductImage(file);
  try {
    const dataUrl = await input._imagePromise;
    if (preview) preview.src = dataUrl;
    input.dataset.imageReady = 'true';
  } catch (error) {
    input._imagePromise = null;
    input.value = '';
    input.dataset.imageReady = 'false';
    if (preview) {
      preview.removeAttribute('src');
      preview.hidden = true;
    }
    notify(error.message);
  }
}

async function createProduct(event) {
  if (event) event.preventDefault();
  const imageInput = document.getElementById('new-product-image');
  const payload = {
    name: document.getElementById('new-product-name')?.value.trim(),
    category: document.getElementById('new-product-category')?.value.trim(),
    detail: document.getElementById('new-product-detail')?.value.trim(),
    price: Number(document.getElementById('new-product-price')?.value),
    stockQuantity: Number(document.getElementById('new-product-stock')?.value)
  };
  if (!payload.name || !payload.category || !payload.detail
      || !Number.isFinite(payload.price) || payload.price <= 0 || payload.price > 10000000
      || !Number.isSafeInteger(payload.stockQuantity) || payload.stockQuantity < 0) {
    return notify('Enter valid product details, a positive price, and a whole-number opening stock count.');
  }
  try {
    if (imageInput?.files?.[0]) {
      if (!imageInput._imagePromise) await previewProductImage(imageInput, 'new-product-image-preview');
      if (!imageInput._imagePromise) return;
      payload.imageDataUrl = await imageInput._imagePromise;
    }
    const response = await apiFetch(`${API_BASE_URL}/api/products`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    await readApiResponse(response);
    await loadProductsFromMySQL();
    notify('Product created.');
    renderProcurement();
  } catch (err) {
    notify(`Product creation failed: ${err.message}`);
  }
}

function editProduct(id) {
  const product = products.find(item => item.id === id);
  if (!product) return;
  const currentStockLabel = product.stock || (Number.isSafeInteger(product.stockQuantity)
    ? (product.stockQuantity === 0 ? 'Unavailable' : 'In stock')
    : 'Unverified');
  closeProductEdit();
  app.insertAdjacentHTML('beforeend', `
    <div id="product-edit-modal" role="dialog" aria-modal="true" aria-labelledby="product-edit-title"
      style="position:fixed;inset:0;z-index:50;background:rgba(15,30,20,.58);display:grid;place-items:center;padding:16px;overflow:auto">
      <section class="panel" style="width:min(560px,100%);max-height:calc(100vh - 32px);overflow:auto;box-shadow:0 20px 60px rgba(0,0,0,.22)">
        <div class="panel-head">
          <div>
            <h2 id="product-edit-title">Edit product</h2>
            <span class="detail">Update catalogue details and, if verified, the physical stock count.</span>
          </div>
          <button type="button" class="outline" aria-label="Close product editor" onclick="closeProductEdit()">✕</button>
        </div>
        <form id="product-edit-form" onsubmit="saveProductEdit(event, ${jsArg(id)})">
          <div class="form-group">
            <label class="form-label" for="product-edit-name">Product name *</label>
            <input id="product-edit-name" class="form-input" maxlength="100" value="${escapeHtml(product.name)}" required />
          </div>
          <div class="form-row">
            <div class="form-group">
              <label class="form-label" for="product-edit-category">Category *</label>
              <input id="product-edit-category" class="form-input" maxlength="60" value="${escapeHtml(product.category)}" required />
            </div>
            <div class="form-group">
              <label class="form-label" for="product-edit-price">Unit price (Tk) *</label>
              <input id="product-edit-price" class="form-input" type="number" min="0.01" max="10000000" step="0.01" value="${escapeHtml(product.price)}" required />
            </div>
          </div>
          <div class="form-group">
            <label class="form-label" for="product-edit-detail">Pack / product detail</label>
            <input id="product-edit-detail" class="form-input" maxlength="160" value="${escapeHtml(product.detail || '')}" />
          </div>
          <div class="form-group">
            <label class="form-label" for="product-edit-image">Replace product photo (optional)</label>
            <input id="product-edit-image" class="form-input" type="file" accept="image/jpeg,image/png,image/webp" onchange="previewProductImage(this,'product-edit-image-preview')" />
            <img id="product-edit-image-preview" alt="Product photo preview" ${product.image_url ? `src="${escapeHtml(product.image_url)}"` : ''} ${product.image_url ? '' : 'hidden'} style="width:120px;height:100px;object-fit:cover;border-radius:10px;border:1px solid var(--line);margin-top:8px" />
            <p class="footnote">Choose a new photo to replace the current one.</p>
          </div>
          <div class="form-group">
            <label class="form-label" for="product-edit-stock">Verified stock quantity (units)</label>
            <input id="product-edit-stock" class="form-input" type="number" min="0" max="9007199254740991" step="1" value="${product.stockQuantity === undefined ? '' : escapeHtml(product.stockQuantity)}" placeholder="Leave blank to keep current count" />
            <p class="footnote">Only enter a number after checking the physical stock. Leave blank to keep the existing count, including an unverified count.</p>
          </div>
          <div class="form-group">
            <label class="form-label" for="product-edit-status">Availability label</label>
            <select id="product-edit-status" class="form-input">
              <option value="">Keep current label: ${escapeHtml(currentStockLabel)}</option>
              <option value="In stock">In stock</option>
              <option value="Low stock">Low stock</option>
              <option value="Unavailable">Unavailable</option>
            </select>
            <p class="footnote">Zero quantity is always marked Unavailable. Use Low stock when the physical count is close to the store's reorder point.</p>
          </div>
          <div style="display:flex;justify-content:flex-end;gap:10px;flex-wrap:wrap;margin-top:18px">
            <button type="button" class="outline" onclick="closeProductEdit()">Cancel</button>
            <button type="submit" class="primary">Save product</button>
          </div>
        </form>
      </section>
    </div>
  `);
  document.getElementById('product-edit-name')?.focus();
}

function closeProductEdit() {
  document.getElementById('product-edit-modal')?.remove();
}

async function saveProductEdit(event, id) {
  event.preventDefault();
  const name = document.getElementById('product-edit-name')?.value.trim() || '';
  const category = document.getElementById('product-edit-category')?.value.trim() || '';
  const detail = document.getElementById('product-edit-detail')?.value.trim() || '';
  const price = Number(document.getElementById('product-edit-price')?.value);
  const stockValue = document.getElementById('product-edit-stock')?.value.trim() || '';
  const stockStatus = document.getElementById('product-edit-status')?.value || '';
  const update = { name, category, detail, price };
  const imageInput = document.getElementById('product-edit-image');
  if (imageInput?.files?.[0]) {
    try {
      if (!imageInput._imagePromise) await previewProductImage(imageInput, 'product-edit-image-preview');
      if (!imageInput._imagePromise) return;
      update.imageDataUrl = await imageInput._imagePromise;
    } catch (error) {
      return notify(error.message);
    }
  }
  if (stockValue !== '') update.stockQuantity = Number(stockValue);
  if (stockStatus) update.stock = stockStatus;
  const existingProduct = products.find(item => item.id === id);
  const finalStockQuantity = update.stockQuantity ?? existingProduct?.stockQuantity;
  if (stockStatus && stockStatus !== 'Unavailable' && !Number.isSafeInteger(finalStockQuantity)) {
    return notify('Record a verified whole-number stock count before marking this product In stock or Low stock.');
  }
  if (finalStockQuantity === 0 && stockStatus && stockStatus !== 'Unavailable') {
    return notify('A product with zero stock must be marked Unavailable.');
  }
  if (!name || name.length > 100 || !category || category.length > 60 || detail.length > 160
      || !Number.isFinite(price) || price <= 0 || price > 10000000
      || (update.stockQuantity !== undefined && (!Number.isSafeInteger(update.stockQuantity) || update.stockQuantity < 0))) {
    return notify('Check the product fields, price, and stock quantity.');
  }
  try {
    const response = await apiFetch(`${API_BASE_URL}/api/products/${encodeURIComponent(id)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(update)
    });
    await readApiResponse(response);
    closeProductEdit();
    await loadProductsFromMySQL();
    notify('Product updated.');
    renderProcurement();
  } catch (err) {
    notify(`Product update failed: ${err.message}`);
  }
}

async function reactivateProduct(id) {
  const product = products.find(item => item.id === id);
  if (!product || !Number.isSafeInteger(product.stockQuantity) || product.stockQuantity <= 0) {
    return notify('Record a positive verified stock count before reactivating this product.');
  }
  if (!confirm('Make this product available to customers again?')) return;
  try {
    const response = await apiFetch(`${API_BASE_URL}/api/products/${encodeURIComponent(id)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ active: true, stock: product.stock === 'Low stock' ? 'Low stock' : 'In stock' })
    });
    await readApiResponse(response);
    await loadProductsFromMySQL();
    notify('Product reactivated.');
    renderProcurement();
  } catch (err) {
    notify(`Product could not be reactivated: ${err.message}`);
  }
}

async function deleteProduct(id) {
  if (!window.confirm('Mark this product unavailable? Existing order history will remain.')) return;
  try {
    const response = await apiFetch(`${API_BASE_URL}/api/products/${encodeURIComponent(id)}`, { method: 'DELETE' });
    await readApiResponse(response);
    await loadProductsFromMySQL();
    notify('Product marked unavailable.');
    renderProcurement();
  } catch (err) {
    notify(`Product update failed: ${err.message}`);
  }
}

function showDeliveryFailureDialog(id) {
  closeDeliveryFailureDialog();
  app.insertAdjacentHTML('beforeend', `
    <div id="delivery-failure-modal" role="dialog" aria-modal="true" aria-labelledby="delivery-failure-title"
      style="position:fixed;inset:0;z-index:60;background:rgba(15,30,20,.58);display:grid;place-items:center;padding:16px;overflow:auto">
      <section class="panel" style="width:min(480px,100%);box-shadow:0 20px 60px rgba(0,0,0,.22)">
        <div class="panel-head">
          <div><h2 id="delivery-failure-title">Report failed delivery</h2><span class="detail">Add a short reason so Operations can follow up.</span></div>
          <button type="button" class="outline" aria-label="Close" onclick="closeDeliveryFailureDialog()">✕</button>
        </div>
        <label class="form-label" for="delivery-failure-reason">Reason *</label>
        <textarea id="delivery-failure-reason" class="form-input" rows="4" maxlength="255" placeholder="For example: customer unavailable at the address"></textarea>
        <div style="display:flex;justify-content:flex-end;gap:10px;margin-top:16px;flex-wrap:wrap">
          <button type="button" class="outline" onclick="closeDeliveryFailureDialog()">Cancel</button>
          <button type="button" class="primary" onclick="submitDeliveryFailure(${jsArg(id)})">Submit failure report</button>
        </div>
      </section>
    </div>
  `);
  document.getElementById('delivery-failure-reason')?.focus();
}

function closeDeliveryFailureDialog() {
  document.getElementById('delivery-failure-modal')?.remove();
}

async function submitDeliveryFailure(id) {
  const reason = document.getElementById('delivery-failure-reason')?.value.trim() || '';
  if (!reason) return notify('Enter a failure reason before updating the stop.');
  closeDeliveryFailureDialog();
  await updateDeliveryStop(id, 'Failed', reason);
}

async function updateDeliveryStop(id, newStatus, outcomeNote = '') {
  if (newStatus === 'Failed' && !outcomeNote.trim()) {
    return showDeliveryFailureDialog(id);
  }
  const stopObj = liveDeliveries.find(d => d.id === id);
  const previousStatus = stopObj?.status;
  if (stopObj) stopObj.status = newStatus;
  renderDeliveries();

  try {
    const res = await apiFetch(`${API_BASE_URL}/api/deliveries/${encodeURIComponent(id)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        status: newStatus,
        outcome_note: outcomeNote.trim()
      })
    });
    await readApiResponse(res);
    notify(`Stop ${id} marked as ${newStatus}.`);
    await loadDeliveriesFromMySQL();
    await loadOrdersForOperations();
    renderDeliveries();
  } catch (err) {
    if (stopObj) stopObj.status = previousStatus;
    renderDeliveries();
    notify(`Delivery update failed: ${err.message}`);
  }
}

function renderProcurement() {
  const orderList = allCustomerOrders;
  const suggestedPurchases = procurementNeeds.filter(item => Number(item.recommendedUnits) > 0);

  app.innerHTML = `
    <div class="eyebrow">Operations workspace · orders, inventory and procurement</div>
    <h1 class="page-title">Operations Dashboard</h1>
    <p class="subhead">Manage customer orders, product stock, procurement and delivery handoffs.</p>
    
    <div class="dashboard-grid">
      ${[['Orders', String(orderList.length), 'loaded from Firestore'], ['Suggested SKUs', String(suggestedPurchases.length), 'with known stock and forecast'], ['Unknown stock', String(procurementNeeds.filter(item => item.status === 'stock_quantity_unavailable').length), 'numeric stock not recorded'], ['Deliveries', String(liveDeliveries.length), 'current records']].map(x => `
        <div class="metric"><span>${x[0]}</span><strong>${x[1]}</strong><small>${x[2]}</small></div>
      `).join('')}
    </div>

    <!-- INCOMING CUSTOMER ORDERS PIPELINE (OPERATIONS MANAGER ORDER MANAGEMENT) -->
    <div class="section-bar">
      <div>
        <h2>Customer Orders</h2>
        <span class="detail">Review incoming orders, packing, and courier dispatch.</span>
      </div>
      <button class="outline" onclick="loadOrdersForOperations().then(() => renderProcurement())">⟳ Refresh Orders</button>
    </div>

    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Order ID</th>
            <th>Customer & Area</th>
            <th>Schedule preference</th>
            <th>Total Amount</th>
            <th>Items Summary</th>
            <th>Status</th>
            <th>Operations Actions</th>
          </tr>
        </thead>
        <tbody>
          ${orderList.map(o => {
            const itemsSummary = (o.items && o.items.length) 
              ? o.items.map(it => `${it.productName || it.product_name || it.name || 'Item'} × ${it.quantity}`).join(', ')
              : 'Pantry items';

            let actionHtml = '';
            if (o.status === 'Received') {
              actionHtml = `<button class="primary" style="font-size:11px;padding:4px 8px" onclick="updateOrderStatus(${jsArg(o.id)},'Confirmed')">Approve Order</button>`;
            } else if (o.status === 'Confirmed') {
              actionHtml = `<button class="outline" style="font-size:11px;padding:4px 8px" onclick="updateOrderStatus(${jsArg(o.id)},'Preparing')">Pack in Warehouse</button>`;
            } else if (o.status === 'Preparing') {
              actionHtml = `<button class="primary" style="font-size:11px;padding:4px 8px" onclick="updateOrderStatus(${jsArg(o.id)},'Dispatched')">Dispatch to Courier</button>`;
            } else if (o.status === 'Dispatched') {
              actionHtml = `<span class="tag ok" style="font-size:10px">Dispatched to Fleet</span>`;
            } else if (o.status === 'Delivered') {
              actionHtml = `<span class="tag ok" style="font-size:10px">Delivered</span>`;
            } else if (o.status === 'Failed') {
              actionHtml = `
                <div style="display:grid;gap:5px;min-width:190px">
                  <span class="detail">Retry delivery, or close only after returned goods are checked.</span>
                  <button class="outline" style="font-size:10px;padding:4px 8px" onclick="updateOrderStatus(${jsArg(o.id)},'Cancelled')">Close after stock return</button>
                </div>`;
            } else {
              actionHtml = `<span class="tag" style="font-size:10px">${escapeHtml(o.status)}</span>`;
            }

            const statusClass = (o.status === 'Delivered' || o.status === 'Dispatched') ? 'ok' : (o.status === 'Failed' ? 'warn' : '');

            return `
              <tr>
                <td><strong>${escapeHtml(o.id)}</strong></td>
                <td>${escapeHtml(o.customerName || o.customer_name || 'Subscriber')}<br><small class="detail">${escapeHtml(o.deliveryArea || o.delivery_area || 'Unknown area')}</small></td>
                <td><span class="tag">${escapeHtml(o.schedule || 'Weekly')}</span></td>
                <td><strong>${money(o.totalAmount ?? o.total_amount ?? 0)}</strong></td>
                <td><small class="detail" style="display:inline-block;max-width:240px;line-height:1.3">${escapeHtml(itemsSummary)}</small></td>
                <td><span class="tag ${statusClass}">${escapeHtml(o.status)}</span></td>
                <td>${actionHtml}</td>
              </tr>
            `;
          }).join('') || '<tr><td colspan="7">No orders are available.</td></tr>'}
        </tbody>
      </table>
    </div>

    <section class="panel" style="margin-top:20px">
      <h2>Add a product</h2>
      <p class="detail">A verified opening stock count is required before customers can order this product.</p>
      <form onsubmit="createProduct(event)" style="margin-top:14px">
        <div class="form-row">
          <div class="form-group"><label class="form-label" for="new-product-name">Product name</label><input id="new-product-name" class="form-input" maxlength="100" required /></div>
          <div class="form-group"><label class="form-label" for="new-product-category">Category</label><input id="new-product-category" class="form-input" maxlength="60" required /></div>
        </div>
        <div class="form-row">
          <div class="form-group"><label class="form-label" for="new-product-detail">Pack / product detail</label><input id="new-product-detail" class="form-input" maxlength="160" required /></div>
          <div class="form-group"><label class="form-label" for="new-product-price">Price (Tk)</label><input id="new-product-price" class="form-input" type="number" min="0.01" max="10000000" step="0.01" required /></div>
        </div>
        <div class="form-group"><label class="form-label" for="new-product-stock">Opening stock (units)</label><input id="new-product-stock" class="form-input" type="number" min="0" step="1" required /></div>
        <div class="form-group">
          <label class="form-label" for="new-product-image">Product photo (optional)</label>
          <input id="new-product-image" class="form-input" type="file" accept="image/jpeg,image/png,image/webp" onchange="previewProductImage(this,'new-product-image-preview')" />
          <p class="footnote">Choose a photo from your phone or computer. JPG, PNG, or WebP. Images are resized before upload.</p>
          <img id="new-product-image-preview" alt="Product photo preview" hidden style="width:120px;height:100px;object-fit:cover;border-radius:10px;border:1px solid var(--line);margin-top:8px" />
        </div>
        <button class="primary" type="submit">Create product</button>
      </form>
    </section>

    <!-- BULK BUYING LIST & AGGREGATE DEMAND -->
    <div class="section-bar" style="margin-top:24px">
      <div><h2>Procurement recommendations</h2><span class="detail">Deterministic demand forecast minus recorded numeric stock; review before purchasing.</span></div>
      <span class="tag">Administrator approval required</span>
    </div>
    <div class="table-wrap">
      <table>
        <thead><tr><th>Product</th><th>Forecast (units/week)</th><th>Known stock</th><th>Suggested purchase</th><th>Status</th></tr></thead>
        <tbody>
          ${procurementNeeds.map(item => {
            const product = products.find(row => row.id === item.productId);
            return `<tr>
              <td><strong>${escapeHtml(product ? product.name : item.productId)}</strong></td>
              <td>${item.forecastUnits === null ? 'Insufficient history' : item.forecastUnits}</td>
              <td>${item.stockUnits === null ? 'Unknown' : item.stockUnits}</td>
              <td>${item.recommendedUnits === null ? 'Not calculated' : item.recommendedUnits}</td>
              <td><span class="tag ${item.recommendedUnits === null ? 'warn' : item.recommendedUnits > 0 ? 'warn' : 'ok'}">${escapeHtml(item.status.replaceAll('_', ' '))}</span></td>
            </tr>`;
          }).join('') || '<tr><td colspan="5">No forecast data is available.</td></tr>'}
        </tbody>
      </table>
    </div>
    <section class="panel" style="margin-top:20px">
      <h2>Product catalogue management</h2>
      <p class="footnote">Add and update products above. Enter a verified physical stock count before customers can order an item.</p>
      <div class="table-wrap" style="margin-top:12px">
        <table>
          <thead><tr><th>Product</th><th>Category</th><th>Price</th><th>Stock</th><th>Status</th><th>Actions</th></tr></thead>
          <tbody>${products.map(product => `<tr>
            <td><div style="display:flex;align-items:center;gap:8px">${product.image_url ? `<img src="${escapeHtml(product.image_url)}" alt="" loading="lazy" style="width:42px;height:42px;object-fit:cover;border-radius:8px" />` : ''}<span>${escapeHtml(product.name)}</span></div></td><td>${escapeHtml(product.category)}</td>
            <td>${money(product.price)}</td><td>${Number.isSafeInteger(product.stockQuantity) ? product.stockQuantity : 'Unverified'} <small class="detail">${escapeHtml(product.stock || (Number.isSafeInteger(product.stockQuantity) ? (product.stockQuantity === 0 ? 'Unavailable' : 'In stock') : 'Unknown'))}</small></td>
            <td><span class="tag ${product.active === false ? 'warn' : 'ok'}">${product.active === false ? 'Inactive' : 'Active'}</span></td>
            <td><button class="outline" onclick="editProduct(${jsArg(product.id)})">Edit</button>
              ${product.active === false
                ? `<button class="outline" ${Number.isSafeInteger(product.stockQuantity) && product.stockQuantity > 0 ? '' : 'disabled'} onclick="reactivateProduct(${jsArg(product.id)})">Reactivate</button>`
                : `<button class="outline" onclick="deleteProduct(${jsArg(product.id)})">Mark unavailable</button>`}</td>
          </tr>`).join('') || '<tr><td colspan="6">No product records.</td></tr>'}</tbody>
        </table>
      </div>
    </section>
    <div class="layout" style="margin-top:20px">
      <section class="panel">
        <h2>Record stock receipt</h2>
        <p class="detail">Record actual supplier intake. Accepted units update stock only when numeric stock is already tracked.</p>
        <div class="form-group">
          <label class="form-label" for="receipt-product">Product</label>
          <select id="receipt-product" class="form-input">${products.map(product => `<option value="${escapeHtml(product.id)}">${escapeHtml(product.name)}</option>`).join('')}</select>
        </div>
        <div class="form-row">
          <div class="form-group"><label class="form-label" for="receipt-supplier">Supplier</label><input id="receipt-supplier" class="form-input" maxlength="120" required /></div>
          <div class="form-group"><label class="form-label" for="receipt-unit-cost">Unit cost (Tk)</label><input id="receipt-unit-cost" class="form-input" type="number" min="0" max="10000000" step="0.01" required /></div>
        </div>
        <div class="form-row">
          <div class="form-group"><label class="form-label" for="receipt-received">Received units</label><input id="receipt-received" class="form-input" type="number" min="1" required /></div>
          <div class="form-group"><label class="form-label" for="receipt-accepted">Accepted units</label><input id="receipt-accepted" class="form-input" type="number" min="0" required /></div>
          <div class="form-group"><label class="form-label" for="receipt-rejected">Rejected units</label><input id="receipt-rejected" class="form-input" type="number" min="0" required /></div>
        </div>
        <div class="form-group"><label class="form-label" for="receipt-reason">Rejection reason</label><input id="receipt-reason" class="form-input" maxlength="255" /></div>
        <button id="receipt-submit" class="primary" onclick="saveStockReceipt()">Save stock receipt</button>
      </section>
      <section class="panel">
        <h2>Inventory risk check</h2>
        <p class="detail">${inventorySummary?.spoilageDataAvailable
          ? `${inventorySummary.spoilageRisks.length} recorded expiry risks.${inventorySummary.lotsMissingExpiry ? ` ${inventorySummary.lotsMissingExpiry} of ${inventorySummary.stockLotCount} lots have no expiry date; this estimate is incomplete.` : ''}`
          : inventorySummary?.lotsMissingExpiry
            ? `${inventorySummary.lotsMissingExpiry} stock lots have no expiry date; spoilage cannot be estimated.`
            : 'No lot expiry data exists; spoilage cannot be estimated.'}</p>
        <div class="review-block"><strong>${inventorySummary?.lowStock.length || 0}</strong> low-stock or out-of-stock products.</div>
        ${(inventorySummary?.lowStock || []).map(item => `
          <div class="review-block">
            <strong>${escapeHtml(item.productName || item.productId)}</strong>
            <span class="detail"> · ${escapeHtml(item.status || 'Low stock')} · ${item.stock === null ? 'quantity unverified' : `${item.stock} units recorded`}</span>
          </div>
        `).join('')}
        ${(inventorySummary?.spoilageRisks || []).map(item => `<div class="review-block"><strong>${escapeHtml(item.productId)}</strong> · ${item.daysUntilExpiry} days to expiry · ${item.risk} risk</div>`).join('')}
        ${(stockReceipts.slice(0, 5)).map(receipt => `<div class="review-block">${escapeHtml(receipt.productName || '')} · ${escapeHtml(receipt.supplierName || '')} · accepted ${receipt.acceptedUnits || 0}</div>`).join('')}
      </section>
    </div>
    <section class="panel" style="margin-top:20px">
      <h2>Bangla / English business assistant</h2>
      <p class="detail">Chat naturally in Bangla or English. Business figures are grounded in authorized Firestore records.</p>
      <div class="assistant-chat" aria-live="polite" style="display:grid;gap:10px;margin:14px 0;max-height:360px;overflow:auto">
        ${assistantConversation.map(message => `<div class="callout" style="white-space:pre-wrap"><strong>${message.role === 'user' ? 'You' : 'AgriBasket AI'}</strong><br>${escapeHtml(message.content)}</div>`).join('') || '<p class="detail">Ask a question or start with a greeting.</p>'}
      </div>
      <form onsubmit="askBusinessAssistant(event)">
        <div class="form-row">
          <input id="business-question" class="form-input" maxlength="1000" placeholder="Ask anything about your business..." required />
          <button class="primary" type="submit">Send</button>
        </div>
      </form>
    </section>
  `;
}

function renderDeliveries() {
  const stops = liveDeliveries;
  const areaMap = new Map();
  for (const stop of stops) {
    const area = String(stop.clusterArea || stop.cluster_area || stop.clusterRoute || stop.cluster_route || 'Area not set').trim();
    if (!areaMap.has(area)) areaMap.set(area, []);
    areaMap.get(area).push(stop);
  }
  const areaGroups = [...areaMap.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([area, areaStops]) => ({ area, stops: areaStops }));

  const renderStopRow = (r) => {
    let actionsHtml = '';
    if (r.status === 'Delivered') {
      actionsHtml = `<span class="tag ok" style="font-size:11px;padding:3px 8px;font-weight:700">✓ Delivered</span>`;
    } else if (r.status === 'Failed' && currentUser.role === 'operations') {
      actionsHtml = `
        <div style="display:grid;gap:5px;min-width:170px">
          <span class="tag warn" style="font-size:11px">⚠ Failed: ${escapeHtml(r.outcomeNote || "No reason recorded.")}</span>
          <button class="outline" style="font-size:10px;padding:4px 8px" onclick="retryFailedDelivery(${jsArg(r.id)})">Requeue for another attempt</button>
        </div>
      `;
    } else if (r.status === 'Failed') {
      actionsHtml = `<span class="tag warn" style="font-size:11px;padding:3px 8px;font-weight:700">⚠ Failed</span>`;
    } else if (currentUser.role === 'delivery' && r.status === 'Dispatched') {
      actionsHtml = `
        <div style="display:flex;gap:4px">
          <button class="primary" style="font-size:10px;padding:4px 8px" onclick="updateDeliveryStop(${jsArg(r.id)},'Delivered')">Mark Delivered</button>
          <button class="outline" style="font-size:10px;padding:4px 8px" onclick="updateDeliveryStop(${jsArg(r.id)},'Failed')">Mark Failed</button>
        </div>
      `;
    } else if (currentUser.role === 'operations' && ['Queued', 'Dispatched'].includes(r.status)) {
      actionsHtml = `
        <div style="display:grid;gap:6px;min-width:170px">
          <select id="delivery-courier-${escapeHtml(r.id)}" class="form-input" aria-label="Assign courier for delivery ${escapeHtml(r.id)}">
            <option value="">Select courier</option>
            ${deliveryStaff.map(staff => `<option value="${escapeHtml(staff.id)}" ${r.assignedCourierUid === staff.id ? 'selected' : ''}>${escapeHtml(staff.full_name || staff.email || staff.id)}</option>`).join('')}
          </select>
          <button class="outline" style="font-size:10px;padding:4px 8px" onclick="assignDeliveryStop(${jsArg(r.id)})">Assign courier</button>
        </div>
      `;
    } else {
      actionsHtml = `<span class="tag">${r.status === 'Queued' ? 'Awaiting dispatch' : 'View only'}</span>`;
    }

    return `
      <div class="delivery-stop">
        <strong>${escapeHtml(r.id)}</strong>
        <span class="stop-address">${escapeHtml(r.address)}<br><small class="detail">${escapeHtml(r.itemsSummary || r.items_summary || '')}</small>${r.customerPhone ? '<br><small class="detail">Phone: ' + escapeHtml(r.customerPhone) + '</small>' : ''}<br><small class="detail">${r.assignedCourierName ? 'Courier: ' + escapeHtml(r.assignedCourierName) : (r.status === 'Queued' ? 'No courier assigned' : '')}</small></span>
        <span class="tag ${r.status === 'Failed' ? 'warn' : r.status === 'Delivered' ? 'ok' : ''}">${escapeHtml(r.status)}</span>
        <div>${actionsHtml}</div>
      </div>
    `;
  };

  app.innerHTML = `
    <div class="eyebrow">${currentUser.role === 'operations' ? 'Operations workspace · courier assignments' : 'Delivery staff · assigned courier stops'}</div>
    <h1 class="page-title">${currentUser.role === 'operations' ? 'Delivery Operations' : 'My deliveries'}</h1>
    <p class="subhead">${currentUser.role === 'operations' ? 'Assign each queued delivery to a courier before dispatch.' : 'Only deliveries assigned to your courier account are shown here.'} Delivery grouping is by area; route order is not optimized.</p>
    ${currentUser.role === 'operations' ? `<button class="outline" onclick="loadDeliveryGroups()">Group stops by area</button>` : ''}
    ${deliveryGroups ? `<div class="callout">${escapeHtml(deliveryGroups.limitation)} ${deliveryGroups.groups.map(group => `${escapeHtml(group.area)} (${group.deliveryIds.length})`).join(', ')}</div>` : ''}
    <div class="panel" style="margin-top:22px">
      ${areaGroups.map(({ area, stops: areaStops }) => `
        <section>
          <div class="section-bar" style="margin-top:0">
            <div><h2>${escapeHtml(area)}</h2><span class="detail">${areaStops.length} delivery stops</span></div>
            <span class="tag">Area</span>
          </div>
          ${areaStops.map(renderStopRow).join('')}
        </section>
      `).join('') || '<p class="detail">No delivery stops are available for this account.</p>'}
      <div class="callout" style="margin-top:16px">Only authenticated delivery staff can update dispatched stops. Stops are grouped by delivery area; driving order is not optimized.</div>
    </div>
  `;
}

function renderSales() {
  const rows = salesReport?.rows || [];
  const maxUnits = Math.max(1, ...rows.map(item => item.units));
  app.innerHTML = `
    <div class="eyebrow">Operator reports · delivered orders only</div>
    <h1 class="page-title">Sales analysis</h1>
    <p class="subhead">Last ${salesReport?.rangeDays || 28} days · figures are calculated from delivered Firestore orders.</p>
    <div class="section-bar">
      <div><h2>Products sold, highest first</h2><span class="detail">Cancelled and failed quantities excluded.</span></div>
      <button class="outline" onclick="exportSalesCSV()" ${salesReport ? '' : 'disabled'}>Export CSV</button>
    </div>
    <div class="layout">
      <section class="panel">
        <div class="bar-list">
          ${rows.map(({ name, units }) => `
            <div class="bar-row">
              <strong>${escapeHtml(name)}</strong>
              <div class="bar-track"><div class="bar-fill" style="width:${Math.max(5, units / maxUnits * 100)}%"></div></div>
              <b>${units}</b>
            </div>
          `).join('') || '<p class="detail">No delivered order sales are available for this period.</p>'}
        </div>
      </section>
      <aside class="panel">
        <h2>Delivered revenue</h2>
        <div class="metric" style="margin:16px 0"><span>Last ${salesReport?.rangeDays || 28} days</span><strong>${money(salesReport?.totalRevenue || 0)}</strong><small>from delivered orders</small></div>
        <h2 style="margin-top:22px">No recorded sales</h2>
        <div class="detail">${salesReport?.zeroSales.map(item => escapeHtml(item.name)).join(', ') || 'No active zero-sales products.'}</div>
        <p class="footnote">The report evaluates at most 1,000 recent orders; use Firestore exports for larger reporting periods.</p>
      </aside>
    </div>
  `;
}

function exportSalesCSV() {
  if (!salesReport) return;
  const rows = [['Product', 'Units sold'], ...salesReport.rows.map(item => [item.name, item.units])];
  const csv = rows.map(row => row.map(value => {
    const raw = String(value);
    const safe = /^[\s\u0000-\u001f]*[=+\-@]/.test(raw) ? `'${raw}` : raw;
    return `"${safe.replaceAll('"', '""')}"`;
  }).join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'agribasket-sales.csv';
  link.click();
  URL.revokeObjectURL(url);
}

function toggleAssistant(forceOpen) { const panel=document.getElementById('assistant-panel'), launcher=document.getElementById('assistant-launcher'); if(!panel||!launcher)return; const open=typeof forceOpen==='boolean'?forceOpen:panel.hidden; panel.hidden=!open; launcher.setAttribute('aria-expanded',String(open)); if(open)document.getElementById('assistant-input')?.focus(); }
function appendAssistantMessage(roleName,message) { const list=document.getElementById('assistant-messages'); if(!list)return; const bubble=document.createElement('div'); bubble.className='assistant-bubble '+(roleName==='user'?'assistant-user':'assistant-bot'); bubble.textContent=message; list.appendChild(bubble); list.scrollTop=list.scrollHeight; }
async function askFloatingAssistant(event) { event.preventDefault(); const input=document.getElementById('assistant-input'), question=input?.value.trim(); if(!question)return; appendAssistantMessage('user',question); input.value=''; try { const response=await apiFetch(API_BASE_URL+'/api/ai/business-assistant',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({question,history:[]})}); const result=await readApiResponse(response); appendAssistantMessage('assistant',result.answer||'I could not find an answer.'); } catch(error) { const q=question.toLowerCase(); const fallback=q.includes('product')||q.includes('catalogue')?'Browse the catalogue, search by product name, choose quantities, and review your basket. In demo mode, checkout is simulated.':q.includes('order')||q.includes('checkout')?'Add available items to your basket, review quantities, then confirm. Demo orders stay in this browser session and never reach the live database.':'I can explain the AgriBasket demo. Try asking about products, the basket, checkout, or delivery.'; appendAssistantMessage('assistant',recruiterDemoMode?fallback:'The assistant is temporarily unavailable: '+error.message); } }

// ----------------------------------------------------------------------------
// 10. INITIALIZATION
// ----------------------------------------------------------------------------
document.addEventListener('DOMContentLoaded', async () => {
  loadProductsFromMySQL();
  loadDeliveriesFromMySQL();
  loadOrdersForOperations();

  const savedId = localStorage.getItem('agribasket_user_id');
  if (savedId) {
    const user = await fetchSubscriberProfile(savedId);
    if (user) {
      if (user.role === 'customer' || !user.role) {
        await loadUserOrdersFromMySQL();
      }
      if (user.role === 'operations') {
        showPage('procurement');
      } else if (user.role === 'delivery') {
        showPage('deliveries');
      } else {
        showPage('catalogue');
      }
      return;
    }
  }

  // Guests can browse the catalogue; ordering still requires an authenticated customer account.
  currentUser = null;
  isLoggedIn = false;
  basket = {};
  role = 'guest';
  authMode = 'login';
  updateHeaderDOM();
  paintNav();
  showPage('catalogue');
});
