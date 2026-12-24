// ============================ LedgerFlow — Data layer (IndexedDB) ============================
const DB_NAME = 'ledgerflow_db';
const DB_VERSION = 4;

let db = null;

function openDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = (e) => {
      const d = req.result;
      const tx = e.target.transaction;

      if (!d.objectStoreNames.contains('transactions')) {
        const ts = d.createObjectStore('transactions', { keyPath: 'id', autoIncrement: true });
        ts.createIndex('date', 'date', { unique: false });
        ts.createIndex('type', 'type', { unique: false });
        ts.createIndex('accountId', 'accountId', { unique: false });
        ts.createIndex('categoryId', 'categoryId', { unique: false });
        ts.createIndex('recurringId', 'recurringId', { unique: false });
      }
      if (!d.objectStoreNames.contains('accounts')) d.createObjectStore('accounts', { keyPath: 'id', autoIncrement: true });
      if (!d.objectStoreNames.contains('categories')) d.createObjectStore('categories', { keyPath: 'id', autoIncrement: true });
      if (!d.objectStoreNames.contains('currencies')) d.createObjectStore('currencies', { keyPath: 'code' });
      if (!d.objectStoreNames.contains('budgets')) d.createObjectStore('budgets', { keyPath: 'id', autoIncrement: true });
      if (!d.objectStoreNames.contains('recurring')) d.createObjectStore('recurring', { keyPath: 'id', autoIncrement: true });
      if (!d.objectStoreNames.contains('goals')) d.createObjectStore('goals', { keyPath: 'id', autoIncrement: true });
      if (!d.objectStoreNames.contains('settings')) d.createObjectStore('settings', { keyPath: 'key' });
    };
    req.onsuccess = () => { db = req.result; resolve(db); };
    req.onerror = () => reject(req.error);
  });
}

function getStore(name, mode = 'readonly') {
  if (!db) throw new Error('DB not open');
  return db.transaction([name], mode).objectStore(name);
}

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

async function getAll(storeName) {
  const store = getStore(storeName);
  return new Promise((resolve, reject) => {
    const r = store.getAll();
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

const DEFAULT_SETTINGS = {
  theme: 'light',
  currency: 'USD',
  weekStart: 1,
  monthStart: 1,
  budgetMode: false,
  budgetPeriod: 'month',
  budgetLimit: '0',
  passcode: null,
  passcodeTimeout: 30,
  firstRun: true,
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

const DEFAULT_CATEGORIES = [
  { name: 'Food & Dining', type: 'expense', icon: '🍽️', color: '#ef4444' },
  { name: 'Transport', type: 'expense', icon: '🚗', color: '#f59e0b' },
  { name: 'Shopping', type: 'expense', icon: '🛍️', color: '#ec4899' },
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
  { code: 'INR', symbol: '₹', rateToMain: '83.40', isMain: false },
];

async function seedDefaults() {
  const accounts = await getAll('accounts');
  if (accounts.length > 0) return;

  for (const c of DEFAULT_CATEGORIES) await put('categories', c);
  for (const a of DEFAULT_ACCOUNTS) await put('accounts', a);
  for (const c of DEFAULT_CURRENCIES) await put('currencies', c);
  // firstRun is set to false in finishOnboard(), not here
}

window.ldb = {
  openDB, put, del, getAll, getById, clearStore,
  getSetting, setSetting, loadSettings, seedDefaults,
};
