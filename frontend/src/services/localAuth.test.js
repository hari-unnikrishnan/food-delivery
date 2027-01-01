import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';

const values = new Map();
globalThis.localStorage = {
  getItem: (key) => values.get(key) || null,
  setItem: (key, value) => values.set(key, String(value)),
  removeItem: (key) => values.delete(key),
};

const { authenticateDemoCustomer, registerDemoCustomer } = await import('./localAuth.js');

beforeEach(() => values.clear());

test('registers a browser account and signs in by email without storing its password', async () => {
  const password = 'TestPass9!';
  const user = await registerDemoCustomer({
    full_name: 'Riya Sharma',
    username: 'riya',
    email: 'RIYA@example.com',
    password,
    confirm_password: password,
    phone: '1234567890',
  });

  assert.equal(user.role, 'customer');
  assert.equal(user.first_name, 'Riya');
  assert.equal(user.last_name, 'Sharma');
  assert.equal((await authenticateDemoCustomer('riya@example.com', password)).username, 'riya');
  assert.equal(values.get('zc_browser_demo_accounts').includes(password), false);
});

test('rejects duplicate usernames and invalid passwords', async () => {
  const account = {
    full_name: 'Riya Sharma',
    username: 'riya',
    email: 'riya@example.com',
    password: 'TestPass9!',
    confirm_password: 'TestPass9!',
  };
  await registerDemoCustomer(account);

  await assert.rejects(
    registerDemoCustomer({ ...account, email: 'another@example.com' }),
    { field: 'username' },
  );
  await assert.rejects(
    registerDemoCustomer({ ...account, username: 'another-user' }),
    { field: 'email' },
  );
  await assert.rejects(
    authenticateDemoCustomer('riya', 'wrong-password'),
    /Check your username and password/,
  );
});
