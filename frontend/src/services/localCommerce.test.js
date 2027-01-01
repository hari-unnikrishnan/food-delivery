import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';
import { registerDemoCustomer } from './localAuth.js';
import { handleLocalCommerceRequest } from './localCommerce.js';

class MemoryStorage {
  values = new Map();

  getItem(key) {
    return this.values.get(key) ?? null;
  }

  setItem(key, value) {
    this.values.set(key, String(value));
  }

  removeItem(key) {
    this.values.delete(key);
  }
}

globalThis.localStorage = new MemoryStorage();
globalThis.sessionStorage = new MemoryStorage();

const request = (method, url, data) => handleLocalCommerceRequest({
  method,
  url,
  data: data === undefined ? undefined : JSON.stringify(data),
});

describe('local browser commerce demo', () => {
  let user;

  beforeEach(async () => {
    localStorage.values.clear();
    sessionStorage.values.clear();
    user = await registerDemoCustomer({
      full_name: 'Demo Customer',
      username: 'demo-customer',
      email: 'demo@example.test',
      password: 'demo-password',
      confirm_password: 'demo-password',
    });
    localStorage.setItem('zc_user', JSON.stringify(user));
  });

  it('keeps cart, wishlist, and coupon data in the signed-in browser account', () => {
    const cart = request('post', '/orders/cart/', { food_item_id: 1, quantity: 2 });
    assert.equal(cart.summary.item_count, 2);

    const discounted = request('post', '/orders/cart/coupon/', { code: 'first50' });
    assert.equal(discounted.coupon_code, 'FIRST50');
    assert.equal(discounted.summary.discount_amount, '12.00');

    assert.deepEqual(request('post', '/auth/wishlist/', { food_item_id: 1 }), { added: true });
    assert.equal(request('get', '/auth/wishlist/')[0].id, 1);
    assert.equal(request('get', '/orders/cart/').summary.total_amount, discounted.summary.total_amount);
    const reduced = request('patch', '/orders/cart/', { item_id: 1, quantity: 1 });
    assert.equal(reduced.coupon_code, '');
  });

  it('creates a no-charge demo order and advances its tracking to delivery', () => {
    const address = request('post', '/auth/addresses/', {
      label: 'Home',
      street_address: '10 Demo Road',
      city: 'Bengaluru',
      state: 'Karnataka',
      postal_code: '560001',
      country: 'India',
      is_default: true,
    });
    request('post', '/orders/cart/', { food_item_id: 1, quantity: 1 });

    const order = request('post', '/orders/', {
      address_id: address.id,
      payment_method: 'upi_sandbox',
    });
    assert.equal(order.status, 'pending');
    assert.equal(order.payment_status, 'pending');

    const paid = request('post', `/orders/${order.id}/simulate_payment/`);
    assert.equal(paid.status, 'on_the_way');
    assert.equal(paid.payment_status, 'completed');
    assert.equal(request('get', '/orders/cart/').items.length, 0);

    let tracking = request('get', `/delivery/track/${order.id}/`);
    assert.equal(tracking.tracking_mode, 'simulated');
    for (let step = 0; step < 5; step += 1) {
      tracking = request('post', `/delivery/assignments/${tracking.id}/update_location/`, {
        tracking_mode: 'simulated',
      });
    }
    assert.equal(tracking.route_progress, 100);
    assert.equal(tracking.status, 'delivered');
    assert.equal(request('get', `/orders/${order.id}/`).status, 'delivered');
  });

  it('places COD demo orders without allowing real payment methods', () => {
    const address = request('post', '/auth/addresses/', {
      street_address: '10 Demo Road',
      city: 'Bengaluru',
      state: 'Karnataka',
      postal_code: '560001',
      country: 'India',
    });
    request('post', '/orders/cart/', { food_item_id: 1, quantity: 41 });
    assert.throws(
      () => request('post', '/orders/', {
        address_id: address.id,
        payment_method: 'cod',
      }),
      (error) => error.response?.status === 400,
    );
    request('patch', '/orders/cart/', { item_id: 1, quantity: 1 });
    assert.throws(
      () => request('post', '/orders/', { address_id: address.id, payment_method: 'card' }),
      (error) => error.response?.status === 400,
    );

    const order = request('post', '/orders/', { address_id: address.id, payment_method: 'cod' });
    assert.equal(order.status, 'on_the_way');
    assert.equal(order.payment_status, 'pending');
    assert.equal(request('get', `/delivery/track/${order.id}/`).status, 'in_transit');
  });
});
