// ============================ LedgerFlow — Data layer (IndexedDB) ============================
const DB_NAME = 'ledgerflow_db';
const DB_VERSION = 5;

let db = null;

function openDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = (e) => {
      const d = req.result;
      const tx = e.target.transaction;

      // Transactions
      if (!d.objectStoreNames.contains('transactions')) {
        const ts = d.createObjectStore('transactions', { keyPath: 'id', autoIncrement: true });
        ts.createIndex('date', 'date', { unique: false });
        ts.createIndex('type', 'type', { unique: false });
        ts.createIndex('accountId', 'accountId', { unique: false });
        ts.createIndex('categoryId', 'categoryId', { unique: false });
        ts.createIndex('recurringId', 'recurringId', { unique: false });
      }
      // Accounts
      if (!d.objectStoreNames.contains('accounts')) {
        d.createObjectStore('accounts', { keyPath: 'id', autoIncrement: true });
      }
      // Categories
      if (!d.objectStoreNames.contains('categories')) {
        d.createObjectStore('categories', { keyPath: 'id', autoIncrement: true });
      }
      // Currencies
      if (!d.objectStoreNames.contains('currencies')) {
        d.createObjectStore('currencies', { keyPath: 'code' });
      }
      // Budgets
      if (!d.objectStoreNames.contains('budgets')) {
        d.createObjectStore('budgets', { keyPath: 'id', autoIncrement: true });
      }
      // Recurring templates
      if (!d.objectStoreNames.contains('recurring')) {
        d.createObjectStore('recurring', { keyPath: 'id', autoIncrement: true });
      }
      // Savings goals
      if (!d.objectStoreNames.contains('goals')) {
        d.createObjectStore('goals', { keyPath: 'id', autoIncrement: true });
      }
      // Settings key/value
      if (!d.objectStoreNames.contains('settings')) {
        d.createObjectStore('settings', { keyPath: 'key' });
      }
    };
    req.onsuccess = () => { db = req.result; resolve(db); };
    req.onerror = () => reject(req.error);
  });
}

function getStore(name, mode = 'readonly') {
  if (!db) throw new Error('DB not open');
  return db.transaction([name], mode).objectStore(name);
}

// ---------- Generic helpers ----------
async function put(storeName, data) {
  const store = getStore(storeName, 'readwrite');
  return new Promise((resolve, reject) => {
    const r = store.put(data);
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}

async function del(storeName, id) {
  const store = getStore(storeName, 'readwrite');
  return new Promise((resolve, reject) => {
    const r = store.delete(id);
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}

async function getAll(storeName, indexName = null, range = null) {
  const store = getStore(storeName);
  const target = indexName ? store.index(indexName) : store;
  return new Promise((resolve, reject) => {
    const r = range ? target.getAll(range) : target.getAll();
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}

async function getById(storeName, id) {
  const store = getStore(storeName);
  return new Promise((resolve, reject) => {
    const r = store.get(id);
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}

async function clearStore(storeName) {
  const store = getStore(storeName, 'readwrite');
  return new Promise((resolve, reject) => {
    const r = store.clear();
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}

// ---------- Settings ----------
const DEFAULT_SETTINGS = {
  theme: 'light',           // light | dark | system
  currency: 'USD',
  weekStart: 1,             // 1=Mon, 0=Sun
  monthStart: 1,
  budgetMode: false,
  budgetPeriod: 'month',    // month | week
  budgetLimit: '0',
  passcode: null,           // string PIN or null
  passcodeType: 'pin',      // pin | biometric (simulated)
  passcodeTimeout: 30,      // seconds
  firstRun: true,
  accountsLimit: null,      // null = unlimited
  darkMode: false,
};

async function getSetting(key, def) {
  const rows = await getAll('settings');
  const row = rows.find((r) => r.key === key);
  if (row) return row.value;
  return def !== undefined ? def : DEFAULT_SETTINGS[key];
}

async function setSetting(key, value) {
  await put('settings', { key, value });
}

async function loadSettings() {
  const s = {};
  for (const k of Object.keys(DEFAULT_SETTINGS)) s[k] = await getSetting(k);
  return s;
}

// ---------- Seed defaults ----------
const DEFAULT_CATEGORIES = [
  { name: 'Food & Dining', type: 'expense', icon: '🍽️', color: '#ef4444' },
  { name: 'Transport', type: 'expense', icon: '🚗', color: '#f59e0b' },
  { name: 'Shopping', type: 'expense', icon: '🛒', color: '#ec4899' },
  { name: 'Bills & Utilities', type: 'expense', icon: '💡', color: '#f97316' },
  { name: 'Housing / Rent', type: 'expense', icon: '🏠', color: '#8b5cf6' },
  { name: 'Healthcare', type: 'expense', icon: '💊', color: '#14b8a6' },
  { name: 'Entertainment', type: 'expense', icon: '🎬', color: '#d946ef' },
  { name: 'Groceries', type: 'expense', icon: '🛒', color: '#22c55e' },
  { name: 'Salary', type: 'income', icon: '💰', color: '#10b981' },
  { name: 'Freelance', type: 'income', icon: '💼', color: '#3b82f6' },
  { name: 'Investments', type: 'income', icon: '📈', color: '#06b6d4' },
  { name: 'Gifts', type: 'income', icon: '🎁', color: '#84cc16' },
];

const DEFAULT_ACCOUNTS = [
  { name: 'Cash', icon: '💵', currency: 'USD', openingBalance: '0' },
  { name: 'Card', icon: '💳', currency: 'USD', openingBalance: '0' },
  { name: 'Savings', icon: '🏦', currency: 'USD', openingBalance: '0' },
];

const DEFAULT_CURRENCIES = [
  { code: 'USD', symbol: '$', rateToMain: '1', isMain: true },
  { code: 'EUR', symbol: '€', rateToMain: '0.92', isMain: false },
  { code: 'GBP', symbol: '£', rateToMain: '0.79', isMain: false },
  { code: 'JPY', symbol: '¥', rateToMain: '144.50', isMain: false },
  { code: 'CAD', symbol: 'C$', rateToMain: '1.36', isMain: false },
  { code: 'AUD', symbol: 'A$', rateToMain: '1.52', isMain: false },
  { code: 'CHF', symbol: 'Fr', rateToMain: '0.88', isMain: false },
  { code: 'CNY', symbol: '¥', rateToMain: '7.24', isMain: false },
  { code: 'INR', symbol: '₹', rateToMain: '83.40', isMain: false },
];

async function seedDefaults() {
  const settings = await loadSettings();
  if (!settings.firstRun) return;

  // Categories
  for (const c of DEFAULT_CATEGORIES) await put('categories', c);
  // Accounts
  for (const a of DEFAULT_ACCOUNTS) await put('accounts', a);
  // Currencies
  for (const c of DEFAULT_CURRENCIES) await put('currencies', c);
  await setSetting('firstRun', false);
}

// ---------- Exports ----------
window.ldb = {
  openDB, put, del, getAll, getById, clearStore,
  getSetting, setSetting, loadSettings, seedDefaults,
};
