import { DEMO_COUPONS, DEMO_FOOD_ITEMS, DEMO_RESTAURANTS } from './localCatalog.js';
import { updateDemoCustomer } from './localAuth.js';

const MAX_CART_ITEM_QUANTITY = 1_000_000_000;
const CART_PREFIX = 'zc_demo_cart_';
const ORDERS_PREFIX = 'zc_demo_orders_';
const ADDRESSES_PREFIX = 'zc_demo_addresses_';
const TRACKING_PREFIX = 'zc_demo_tracking_';

const normalizePath = (config) => (config.url || '').split('?')[0].replace(/\/+$/, '') || '/';

const readParams = (config) => {
  const params = new URLSearchParams(new URL(config.url || '/', 'https://demo.local').search);
  Object.entries(config.params || {}).forEach(([key, value]) => {
    if (value !== undefined && value !== null) params.set(key, String(value));
  });
  return params;
};

const readBody = (config) => {
  if (typeof config.data !== 'string') return config.data || {};
  return JSON.parse(config.data);
};

const fail = (config, status, detail, extra = {}) => {
  const error = new Error(detail);
  error.config = config;
  error.response = {
    config,
    status,
    statusText: 'Demo API Error',
    headers: { 'x-demo-mode': 'true' },
    data: { detail, ...extra },
  };
  throw error;
};

const readJson = (key, fallback = []) => {
  const raw = localStorage.getItem(key);
  return raw ? JSON.parse(raw) : fallback;
};

const writeJson = (key, value) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    throw new Error('Could not save demo data in this browser. Check available browser storage.');
  }
};

const getCurrentUser = (config) => {
  const raw = localStorage.getItem('zc_user') || sessionStorage.getItem('zc_user');
  const user = raw ? JSON.parse(raw) : null;
  if (!user || user.role !== 'customer' || !user.id) {
    fail(config, 401, 'Sign in to your browser demo account to continue.');
  }
  return user;
};

const storageKey = (prefix, user) => `${prefix}${user.id}`;
const getOrders = (user) => readJson(storageKey(ORDERS_PREFIX, user));
const saveOrders = (user, orders) => writeJson(storageKey(ORDERS_PREFIX, user), orders);
const getAddresses = (user) => readJson(storageKey(ADDRESSES_PREFIX, user));
const saveAddresses = (user, addresses) => writeJson(storageKey(ADDRESSES_PREFIX, user), addresses);
const getStoredCart = (user) => readJson(storageKey(CART_PREFIX, user), {
  restaurant: null,
  items: [],
  coupon_code: '',
});
const saveCart = (user, cart) => writeJson(storageKey(CART_PREFIX, user), cart);

const clearInvalidCoupon = (cart) => {
  if (cart.coupon_code && !makeCartResponse(cart).coupon_code) cart.coupon_code = '';
};

const makeCartResponse = (storedCart) => {
  const items = storedCart.items
    .map((entry) => {
      const food = DEMO_FOOD_ITEMS.find((item) => item.id === Number(entry.food_item));
      if (!food) return null;
      return {
        id: food.id,
        food_item: food.id,
        food_item_detail: food,
        quantity: entry.quantity,
        special_instructions: entry.special_instructions || '',
        line_total: (Number(food.effective_price) * entry.quantity).toFixed(2),
      };
    })
    .filter(Boolean);
  const restaurant = DEMO_RESTAURANTS.find((item) => item.id === Number(storedCart.restaurant));
  const subtotal = items.reduce((sum, item) => sum + Number(item.line_total), 0);
  const coupon = DEMO_COUPONS.find((item) => item.code === storedCart.coupon_code);
  let discount = 0;
  if (coupon && subtotal >= Number(coupon.min_order_amount)) {
    discount = coupon.discount_type === 'percent'
      ? subtotal * Number(coupon.discount_value) / 100
      : Number(coupon.discount_value);
    if (coupon.max_discount) discount = Math.min(discount, Number(coupon.max_discount));
  }
  const taxable = Math.max(0, subtotal - discount);
  const tax = taxable * 0.08;
  const deliveryFee = items.length && restaurant ? Number(restaurant.delivery_fee) : 0;
  return {
    id: items.length ? 'demo-cart' : null,
    restaurant: items.length ? restaurant.id : null,
    restaurant_name: items.length ? restaurant.name : null,
    coupon: coupon?.id || null,
    coupon_code: coupon && discount > 0 ? coupon.code : '',
    items,
    summary: {
      item_count: items.reduce((count, item) => count + item.quantity, 0),
      subtotal: subtotal.toFixed(2),
      discount_amount: discount.toFixed(2),
      tax_amount: tax.toFixed(2),
      delivery_fee: deliveryFee.toFixed(2),
      total_amount: (taxable + tax + deliveryFee).toFixed(2),
    },
  };
};

const toggleWishlist = (user, field, id) => {
  const current = user.customer_profile?.[field] || [];
  const found = current.some((savedId) => Number(savedId) === Number(id));
  const next = found
    ? current.filter((savedId) => Number(savedId) !== Number(id))
    : [...current, Number(id)];
  updateDemoCustomer(user.id, {
    customer_profile: { [field]: next },
  });
  return { added: !found };
};

const getCoordinates = (address) => ({
  latitude: Number(address.latitude) || 12.9716,
  longitude: Number(address.longitude) || 77.5946,
});

const formatAddress = (address) => ({
  ...address,
  ...getCoordinates(address),
});

const getTrackingRecords = (user) => readJson(storageKey(TRACKING_PREFIX, user));
const saveTrackingRecords = (user, records) => writeJson(storageKey(TRACKING_PREFIX, user), records);

const makeTracking = (order) => {
  const restaurant = DEMO_RESTAURANTS.find((item) => item.id === Number(order.restaurant));
  const destination = getCoordinates(order.delivery_address_snapshot || {});
  const progress = order.route_progress || 0;
  const originLat = Number(restaurant?.latitude) || 12.975;
  const originLng = Number(restaurant?.longitude) || 77.605;
  return {
    id: Number(order.id) + 1_000_000,
    order: order.id,
    status: order.status === 'delivered' ? 'delivered' : order.status === 'on_the_way' ? 'in_transit' : 'assigned',
    tracking_mode: 'simulated',
    route_progress: progress,
    restaurant_lat: originLat,
    restaurant_lng: originLng,
    current_lat: originLat + (destination.latitude - originLat) * progress / 100,
    current_lng: originLng + (destination.longitude - originLng) * progress / 100,
    customer_lat: destination.latitude,
    customer_lng: destination.longitude,
    partner_gender: 'male',
    partner_vehicle: 'Scooter',
    partner_rating: '4.90',
  };
};

const saveTrackingForOrder = (user, order) => {
  const records = getTrackingRecords(user).filter((record) => Number(record.order) !== Number(order.id));
  records.push(makeTracking(order));
  saveTrackingRecords(user, records);
};

const orderResponse = (user, order) => {
  const restaurant = DEMO_RESTAURANTS.find((item) => item.id === Number(order.restaurant));
  return {
    ...order,
    restaurant_name: restaurant?.name || 'Demo Restaurant',
    restaurant_image: restaurant?.image_url || '',
    restaurant_address: restaurant?.address || '',
    restaurant_lat: restaurant?.latitude || '12.975000',
    restaurant_lng: restaurant?.longitude || '77.605000',
    customer: user.id,
    customer_name: `${user.first_name || ''} ${user.last_name || ''}`.trim() || user.username,
    customer_phone: user.phone || '',
    customer_email: user.email,
    payment_upi_id: null,
    payment_upi_payee_name: null,
    delivery_status: order.status === 'on_the_way'
      ? 'in_transit'
      : order.status === 'delivered'
        ? 'delivered'
        : 'assigned',
    tracking_mode: 'simulated',
    route_progress: order.route_progress || 0,
    driver_lat: null,
    driver_lng: null,
    driver_name: 'Sam Demo Rider',
    driver_phone: '',
    driver_gender: 'male',
    driver_vehicle: 'Scooter',
    driver_vehicle_number: 'DEMO-001',
    driver_rating: '4.90',
  };
};

const addCartItem = (config, user) => {
  const body = readBody(config);
  const product = DEMO_FOOD_ITEMS.find((item) => item.id === Number(body.food_item_id));
  if (!product || !product.is_available) fail(config, 404, 'Food item not available.');
  const quantity = Number(body.quantity ?? 1);
  if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > MAX_CART_ITEM_QUANTITY) {
    fail(config, 400, `Quantity must be a whole number from 1 to ${MAX_CART_ITEM_QUANTITY.toLocaleString()}.`);
  }

  let cart = getStoredCart(user);
  if (cart.items.length && Number(cart.restaurant) !== product.restaurant) {
    if (!body.replace_cart) {
      fail(config, 409, `Your cart contains items from another restaurant. Replace it with ${product.restaurant_name}?`, {
        requires_replace: true,
      });
    }
    cart = { restaurant: null, items: [], coupon_code: '' };
  }

  const existing = cart.items.find((item) => Number(item.food_item) === product.id);
  if (existing && existing.quantity + quantity > MAX_CART_ITEM_QUANTITY) {
    fail(config, 400, `You can add up to ${MAX_CART_ITEM_QUANTITY.toLocaleString()} units of one product.`);
  }
  if (existing) {
    existing.quantity += quantity;
    if (body.special_instructions) existing.special_instructions = body.special_instructions;
  } else {
    cart.items.push({
      food_item: product.id,
      quantity,
      special_instructions: body.special_instructions || '',
    });
  }
  cart.restaurant = product.restaurant;
  saveCart(user, cart);
  return makeCartResponse(cart);
};

const updateCart = (config, user) => {
  const body = readBody(config);
  const cart = getStoredCart(user);
  const item = cart.items.find((entry) => Number(entry.food_item) === Number(body.item_id));
  if (!item) fail(config, 404, 'Cart item not found.');
  const quantity = Number(body.quantity);
  if (!Number.isSafeInteger(quantity) || quantity < 0 || quantity > MAX_CART_ITEM_QUANTITY) {
    fail(config, 400, `Quantity must be a whole number no greater than ${MAX_CART_ITEM_QUANTITY.toLocaleString()}.`);
  }
  if (quantity === 0) cart.items = cart.items.filter((entry) => entry !== item);
  else item.quantity = quantity;
  clearInvalidCoupon(cart);
  if (!cart.items.length) {
    cart.restaurant = null;
    cart.coupon_code = '';
  }
  saveCart(user, cart);
  return makeCartResponse(cart);
};

const applyCoupon = (config, user) => {
  const body = readBody(config);
  const cart = getStoredCart(user);
  const code = (body.code || '').trim().toUpperCase();
  if (!code) {
    cart.coupon_code = '';
    saveCart(user, cart);
    return makeCartResponse(cart);
  }
  const coupon = DEMO_COUPONS.find((item) => item.code === code);
  if (!coupon) fail(config, 404, 'Invalid or expired coupon code.');
  const subtotal = makeCartResponse(cart).summary.subtotal;
  if (Number(subtotal) < Number(coupon.min_order_amount)) {
    fail(config, 400, `Minimum order of ₹${coupon.min_order_amount} required for this coupon.`);
  }
  cart.coupon_code = code;
  saveCart(user, cart);
  return makeCartResponse(cart);
};

const createAddress = (config, user) => {
  const body = readBody(config);
  for (const field of ['street_address', 'city', 'state', 'postal_code', 'country']) {
    if (!String(body[field] || '').trim()) fail(config, 400, `${field.replace('_', ' ')} is required.`);
  }
  const addresses = getAddresses(user);
  const address = {
    id: Date.now(),
    label: body.label || 'Home',
    street_address: body.street_address.trim(),
    apartment: (body.apartment || '').trim(),
    city: body.city.trim(),
    state: body.state.trim(),
    postal_code: body.postal_code.trim(),
    country: body.country.trim(),
    ...getCoordinates(body),
    is_default: Boolean(body.is_default) || addresses.length === 0,
  };
  const next = addresses.map((item) => ({
    ...item,
    is_default: address.is_default ? false : item.is_default,
  }));
  next.push(address);
  saveAddresses(user, next);
  updateDemoCustomer(user.id, { addresses: next });
  return address;
};

const createOrder = (config, user) => {
  const body = readBody(config);
  const storedCart = getStoredCart(user);
  const cart = makeCartResponse(storedCart);
  if (!cart.items.length) fail(config, 400, 'Add dishes to your cart before placing an order.');
  for (const entry of storedCart.items) {
    const product = DEMO_FOOD_ITEMS.find((item) => item.id === Number(entry.food_item));
    if (!product?.is_available || entry.quantity > product.stock_quantity) {
      fail(config, 400, `${product?.name || 'This dish'} has only ${product?.stock_quantity || 0} demo portions available.`);
    }
  }
  const address = getAddresses(user).find((item) => Number(item.id) === Number(body.address_id));
  if (!address) fail(config, 400, 'Select or add a delivery address before placing this order.');
  if (!['upi_sandbox', 'cod'].includes(body.payment_method)) {
    fail(config, 400, 'Choose the demo payment option or Cash on Delivery.');
  }

  const id = Date.now();
  const order = {
    id,
    order_number: `ZC-DEMO-${String(id).slice(-8)}`,
    restaurant: cart.restaurant,
    address: address.id,
    delivery_address_snapshot: formatAddress(address),
    status: body.payment_method === 'cod' ? 'on_the_way' : 'pending',
    subtotal: cart.summary.subtotal,
    tax_amount: cart.summary.tax_amount,
    delivery_fee: cart.summary.delivery_fee,
    discount_amount: cart.summary.discount_amount,
    total_amount: cart.summary.total_amount,
    coupon: cart.coupon,
    special_instructions: body.special_instructions || '',
    estimated_delivery_mins: 25,
    payment_status: 'pending',
    payment_method: body.payment_method,
    transaction_id: null,
    items: cart.items.map((item, index) => ({
      id: id + index,
      food_item: item.food_item,
      food_name: item.food_item_detail.name,
      unit_price: item.food_item_detail.effective_price,
      quantity: item.quantity,
      total_price: item.line_total,
    })),
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    route_progress: body.payment_method === 'cod' ? 10 : 0,
  };
  const orders = getOrders(user);
  saveOrders(user, [order, ...orders]);
  saveTrackingForOrder(user, order);
  if (body.payment_method === 'cod') {
    saveCart(user, { restaurant: null, items: [], coupon_code: '' });
  }
  return orderResponse(user, order);
};

const simulatePayment = (config, user, orderId) => {
  const orders = getOrders(user);
  const order = orders.find((item) => Number(item.id) === Number(orderId));
  if (!order) fail(config, 404, 'Order not found.');
  if (order.payment_method !== 'upi_sandbox' || order.status !== 'pending') {
    fail(config, 400, 'This order is not waiting for demo payment.');
  }
  order.payment_status = 'completed';
  order.status = 'on_the_way';
  order.route_progress = 10;
  order.updated_at = new Date().toISOString();
  saveOrders(user, orders);
  saveCart(user, { restaurant: null, items: [], coupon_code: '' });
  saveTrackingForOrder(user, order);
  return orderResponse(user, order);
};

const updateTracking = (config, user, trackingId) => {
  const records = getTrackingRecords(user);
  const tracking = records.find((item) => Number(item.id) === Number(trackingId));
  if (!tracking) fail(config, 404, 'Tracking assignment not found.');
  tracking.route_progress = Math.min(100, tracking.route_progress + 20);
  tracking.status = tracking.route_progress >= 100 ? 'delivered' : 'in_transit';
  const orders = getOrders(user);
  const order = orders.find((item) => Number(item.id) === Number(tracking.order));
  if (order) {
    order.route_progress = tracking.route_progress;
    order.status = tracking.route_progress >= 100 ? 'delivered' : 'on_the_way';
    order.updated_at = new Date().toISOString();
    saveOrders(user, orders);
  }
  const refreshed = order ? makeTracking(order) : tracking;
  Object.assign(tracking, refreshed);
  saveTrackingRecords(user, records);
  return tracking;
};

export const isLocalCommerceRequest = (config) => {
  const method = (config.method || 'get').toLowerCase();
  const path = normalizePath(config);
  if (path === '/payments/checkout_config' && method === 'get') return true;
  if (path === '/orders/cart') return ['get', 'post', 'patch', 'delete'].includes(method);
  if (path === '/orders/cart/coupon' && method === 'post') return true;
  if (path === '/orders' && ['get', 'post'].includes(method)) return true;
  if (/^\/orders\/\d+$/.test(path) && method === 'get') return true;
  if (/^\/orders\/\d+\/(cancel|simulate_payment)$/.test(path) && method === 'post') return true;
  if (path === '/auth/addresses' && ['get', 'post'].includes(method)) return true;
  if (/^\/auth\/addresses\/\d+$/.test(path) && method === 'delete') return true;
  if (path === '/auth/me' && method === 'patch') return true;
  if (path === '/auth/wishlist' && ['get', 'post'].includes(method)) return true;
  if (path === '/auth/wishlist/restaurants' && ['get', 'post'].includes(method)) return true;
  if (/^\/delivery\/track\/\d+$/.test(path) && method === 'get') return true;
  return /^\/delivery\/assignments\/\d+\/update_location$/.test(path) && method === 'post';
};

export const handleLocalCommerceRequest = (config) => {
  const method = (config.method || 'get').toLowerCase();
  const path = normalizePath(config);
  const params = readParams(config);
  const user = getCurrentUser(config);

  if (path === '/payments/checkout_config') {
    return {
      demo_mode: true,
      razorpay_enabled: false,
      direct_upi_enabled: false,
      direct_upi_id: '',
      direct_upi_payee_name: '',
    };
  }
  if (path === '/orders/cart') {
    if (method === 'get') return makeCartResponse(getStoredCart(user));
    if (method === 'post') return addCartItem(config, user);
    if (method === 'patch') return updateCart(config, user);
    if (method === 'delete') {
      const cart = getStoredCart(user);
      cart.items = cart.items.filter((item) => Number(item.food_item) !== Number(params.get('item_id')));
      clearInvalidCoupon(cart);
      if (!cart.items.length) {
        cart.restaurant = null;
        cart.coupon_code = '';
      }
      saveCart(user, cart);
      return makeCartResponse(cart);
    }
  }
  if (path === '/orders/cart/coupon') return applyCoupon(config, user);
  if (path === '/auth/addresses') {
    if (method === 'get') return getAddresses(user);
    if (method === 'post') return createAddress(config, user);
  }
  const addressDetail = path.match(/^\/auth\/addresses\/(\d+)$/);
  if (addressDetail) {
    const addresses = getAddresses(user).filter((item) => Number(item.id) !== Number(addressDetail[1]));
    saveAddresses(user, addresses);
    updateDemoCustomer(user.id, { addresses });
    return { detail: 'Address removed.' };
  }
  if (path === '/auth/me' && method === 'patch') {
    const body = readBody(config);
    const updated = updateDemoCustomer(user.id, {
      first_name: body.first_name ?? user.first_name,
      last_name: body.last_name ?? user.last_name,
      phone: body.phone ?? user.phone,
      customer_profile: {
        ...user.customer_profile,
        preferred_cuisine: body.preferred_cuisine ?? user.customer_profile?.preferred_cuisine ?? '',
      },
    });
    return updated;
  }
  if (path === '/auth/wishlist') {
    if (method === 'get') {
      const ids = user.customer_profile?.wishlist_ids || [];
      return DEMO_FOOD_ITEMS.filter((item) => ids.some((id) => Number(id) === item.id));
    }
    if (method === 'post') {
      const body = readBody(config);
      const id = body.food_item_id;
      if (!DEMO_FOOD_ITEMS.some((item) => item.id === Number(id))) fail(config, 404, 'Food item not found.');
      return toggleWishlist(user, 'wishlist_ids', id);
    }
  }
  if (path === '/auth/wishlist/restaurants') {
    if (method === 'get') {
      const ids = user.customer_profile?.restaurant_wishlist_ids || [];
      return DEMO_RESTAURANTS.filter((item) => ids.some((id) => Number(id) === item.id));
    }
    if (method === 'post') {
      const body = readBody(config);
      const id = body.restaurant_id;
      if (!DEMO_RESTAURANTS.some((item) => item.id === Number(id))) fail(config, 404, 'Restaurant not found.');
      return toggleWishlist(user, 'restaurant_wishlist_ids', id);
    }
  }
  if (path === '/orders') {
    if (method === 'get') {
      const orders = getOrders(user).map((order) => orderResponse(user, order));
      return { count: orders.length, next: null, previous: null, results: orders };
    }
    if (method === 'post') return createOrder(config, user);
  }
  const simulatePaymentMatch = path.match(/^\/orders\/(\d+)\/simulate_payment$/);
  if (simulatePaymentMatch) return simulatePayment(config, user, simulatePaymentMatch[1]);
  const cancelOrderMatch = path.match(/^\/orders\/(\d+)\/cancel$/);
  if (cancelOrderMatch) {
    const orders = getOrders(user);
    const order = orders.find((item) => Number(item.id) === Number(cancelOrderMatch[1]));
    if (!order) fail(config, 404, 'Order not found.');
    if (!['pending', 'confirmed'].includes(order.status)) fail(config, 400, 'This order can no longer be cancelled.');
    order.status = 'cancelled';
    order.payment_status = order.payment_status === 'completed' ? 'refunded' : 'cancelled';
    order.updated_at = new Date().toISOString();
    saveOrders(user, orders);
    return orderResponse(user, order);
  }
  const orderDetail = path.match(/^\/orders\/(\d+)$/);
  if (orderDetail) {
    const order = getOrders(user).find((item) => Number(item.id) === Number(orderDetail[1]));
    return order ? orderResponse(user, order) : fail(config, 404, 'Order not found.');
  }
  const trackingMatch = path.match(/^\/delivery\/track\/(\d+)$/);
  if (trackingMatch) {
    const record = getTrackingRecords(user).find((item) => Number(item.order) === Number(trackingMatch[1]));
    if (!record) fail(config, 404, 'Tracking information not found.');
    return record;
  }
  const updateTrackingMatch = path.match(/^\/delivery\/assignments\/(\d+)\/update_location$/);
  if (updateTrackingMatch) return updateTracking(config, user, updateTrackingMatch[1]);
  return null;
};
