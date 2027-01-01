const ACCOUNTS_KEY = 'zc_browser_demo_accounts';
const PASSWORD_HASH_ITERATIONS = 120000;

const fieldError = (field, message) => Object.assign(new Error(message), { field });

const getCrypto = () => {
  if (!globalThis.crypto?.subtle || !globalThis.crypto?.getRandomValues) {
    throw new Error('Browser-only sign-in requires a secure browser context. Open the site over HTTPS.');
  }
  return globalThis.crypto;
};

const toHex = (bytes) => Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');

const fromHex = (hex) => new Uint8Array(hex.match(/.{2}/g).map((byte) => Number.parseInt(byte, 16)));

const hashPassword = async (password, salt) => {
  const cryptoApi = getCrypto();
  const key = await cryptoApi.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveBits'],
  );
  const hash = await cryptoApi.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: fromHex(salt),
      iterations: PASSWORD_HASH_ITERATIONS,
      hash: 'SHA-256',
    },
    key,
    256,
  );
  return toHex(new Uint8Array(hash));
};

const readAccounts = () => {
  const raw = localStorage.getItem(ACCOUNTS_KEY);
  if (!raw) return [];

  const accounts = JSON.parse(raw);
  if (!Array.isArray(accounts)) {
    throw new Error('Saved demo accounts are invalid. Clear this site’s storage and register again.');
  }
  return accounts;
};

const saveAccounts = (accounts) => {
  try {
    localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
  } catch {
    throw new Error('Could not save this demo account in the browser. Check available browser storage.');
  }
};

const publicUser = ({ passwordHash, passwordSalt, ...user }) => user;

export async function registerDemoCustomer(payload) {
  const fullName = (payload.full_name || '').trim();
  const username = (payload.username || '').trim();
  const email = (payload.email || '').trim().toLowerCase();
  const password = payload.password || '';

  if (!fullName) throw fieldError('full_name', 'Full name is required.');
  if (!username) throw fieldError('username', 'Username is required.');
  if (!email) throw fieldError('email', 'Email is required.');
  if (password.length < 6) throw fieldError('password', 'Password must be at least 6 characters.');
  if (payload.confirm_password !== password) {
    throw fieldError('confirm_password', 'Passwords do not match.');
  }

  const accounts = readAccounts();
  if (accounts.some((account) => account.username.toLowerCase() === username.toLowerCase())) {
    throw fieldError('username', 'This username is already taken.');
  }
  if (accounts.some((account) => account.email.toLowerCase() === email)) {
    throw fieldError('email', 'An account with this email already exists.');
  }

  const cryptoApi = getCrypto();
  const salt = toHex(cryptoApi.getRandomValues(new Uint8Array(16)));
  const passwordHash = await hashPassword(password, salt);
  const [firstName = '', ...lastNameParts] = fullName.split(/\s+/);
  const user = {
    id: toHex(cryptoApi.getRandomValues(new Uint8Array(16))),
    username,
    email,
    account_mode: 'browser-demo',
    first_name: firstName,
    last_name: lastNameParts.join(' '),
    role: 'customer',
    phone: (payload.phone || '').trim(),
    avatar_url: '',
    is_verified: false,
    is_active: true,
    date_joined: new Date().toISOString(),
    customer_profile: {
      bio: '',
      date_of_birth: null,
      preferred_cuisine: '',
      loyalty_points: 0,
      wishlist_ids: [],
      restaurant_wishlist_ids: [],
    },
    addresses: [],
    passwordSalt: salt,
    passwordHash,
  };

  saveAccounts([...accounts, user]);
  return publicUser(user);
}

export async function authenticateDemoCustomer(identifier, password) {
  const normalizedIdentifier = identifier.trim().toLowerCase();
  const account = readAccounts().find(
    (item) => item.username.toLowerCase() === normalizedIdentifier
      || item.email.toLowerCase() === normalizedIdentifier,
  );
  if (!account || !account.passwordSalt || !account.passwordHash) {
    throw new Error('No demo account found with those credentials. Register an account in this browser first.');
  }

  const suppliedHash = await hashPassword(password, account.passwordSalt);
  if (suppliedHash !== account.passwordHash) {
    throw new Error('No demo account found with those credentials. Check your username and password.');
  }
  return publicUser(account);
}

export function updateDemoCustomer(userId, changes) {
  const accounts = readAccounts();
  const index = accounts.findIndex((account) => String(account.id) === String(userId));
  if (index < 0) throw new Error('This browser demo account could not be found.');

  const account = accounts[index];
  const updated = {
    ...account,
    ...changes,
    customer_profile: {
      ...account.customer_profile,
      ...changes.customer_profile,
    },
  };
  accounts[index] = updated;
  saveAccounts(accounts);

  const user = publicUser(updated);
  [localStorage, sessionStorage].forEach((storage) => {
    const raw = storage.getItem('zc_user');
    if (raw && String(JSON.parse(raw).id) === String(userId)) {
      storage.setItem('zc_user', JSON.stringify(user));
    }
  });
  return user;
}
