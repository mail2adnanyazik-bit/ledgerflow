/* ============================================================
   LedgerFlow — local data layer (IndexedDB)
   ============================================================ */
(function () {
  'use strict';
  const DB_NAME = 'ledgerflow';
  const DB_VERSION = 1;
  const STORES = ['transactions', 'accounts', 'categories', 'currencies', 'budgets', 'goals', 'recurring', 'settings'];
  let dbPromise = null;

  function keyPathFor(store) {
    if (store === 'currencies') return 'code';
    if (store === 'settings') return 'key';
    return 'id';
  }

  function open() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve, reject) => {
      if (!('indexedDB' in window)) { reject(new Error('IndexedDB is not available in this browser')); return; }
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        STORES.forEach((name) => {
          if (!db.objectStoreNames.contains(name)) db.createObjectStore(name, { keyPath: keyPathFor(name) });
        });
      };
      req.onsuccess = () => {
        const db = req.result;
        db.onversionchange = () => { try { db.close(); } catch (e) {} };
        resolve(db);
      };
      req.onerror = () => reject(req.error || new Error('Could not open the local database'));
      req.onblocked = () => reject(new Error('Local database is blocked by another tab'));
    });
    return dbPromise;
  }

  function wrap(request) {
    return new Promise((resolve, reject) => {
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }
  function done(transaction) {
    return new Promise((resolve, reject) => {
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error || new Error('Transaction aborted'));
    });
  }
  async function store(name, mode) {
    const db = await open();
    return db.transaction(name, mode || 'readonly').objectStore(name);
  }

  async function getAll(name) { return wrap((await store(name)).getAll()); }
  async function get(name, key) { return wrap((await store(name)).get(key)); }
  async function put(name, value) { const s = await store(name, 'readwrite'); return wrap(s.put(value)); }
  async function del(name, key) { const s = await store(name, 'readwrite'); return wrap(s.delete(key)); }
  async function clear(name) { const s = await store(name, 'readwrite'); return wrap(s.clear()); }
  async function count(name) { return wrap((await store(name)).count()); }
  async function replaceAll(name, rows) {
    const db = await open();
    const t = db.transaction(name, 'readwrite');
    const s = t.objectStore(name);
    s.clear();
    (rows || []).forEach((row) => s.put(row));
    await done(t);
  }
  async function putMany(name, rows) {
    if (!rows || !rows.length) return;
    const db = await open();
    const t = db.transaction(name, 'readwrite');
    const s = t.objectStore(name);
    rows.forEach((row) => s.put(row));
    await done(t);
  }

  /* ---------- Settings ---------- */
  async function getSettings() {
    const rows = await getAll('settings');
    const out = {};
    rows.forEach((r) => { out[r.key] = r.value; });
    return out;
  }
  async function setSetting(key, value) { return put('settings', { key, value }); }
  async function setSettings(obj) {
    const rows = Object.keys(obj).map((key) => ({ key, value: obj[key] }));
    return putMany('settings', rows);
  }

  /* ---------- Defaults ---------- */
  const DEFAULT_CATEGORIES = [
    { id: 'c_food', name: 'Food & Dining', type: 'expense', icon: '🍽️', color: '#f59e0b' },
    { id: 'c_groceries', name: 'Groceries', type: 'expense', icon: '🛒', color: '#22c55e' },
    { id: 'c_bills', name: 'Bills & Utilities', type: 'expense', icon: '💡', color: '#8b5cf6' },
    { id: 'c_transport', name: 'Transport', type: 'expense', icon: '🚌', color: '#3b82f6' },
    { id: 'c_car', name: 'Car', type: 'expense', icon: '🚗', color: '#0ea5e9' },
    { id: 'c_clothing', name: 'Clothing', type: 'expense', icon: '👕', color: '#ec4899' },
    { id: 'c_communications', name: 'Communications', type: 'expense', icon: '📱', color: '#06b6d4' },
    { id: 'c_entertainment', name: 'Entertainment', type: 'expense', icon: '🎬', color: '#a855f7' },
    { id: 'c_health', name: 'Health', type: 'expense', icon: '💊', color: '#ef4444' },
    { id: 'c_house', name: 'House', type: 'expense', icon: '🏠', color: '#84cc16' },
    { id: 'c_leisure', name: 'Leisure', type: 'expense', icon: '🎮', color: '#f472b6' },
    { id: 'c_pets', name: 'Pets', type: 'expense', icon: '🐾', color: '#d97706' },
    { id: 'c_sports', name: 'Sports', type: 'expense', icon: '⚽', color: '#10b981' },
    { id: 'c_tax', name: 'Tax', type: 'expense', icon: '🧾', color: '#64748b' },
    { id: 'c_toiletries', name: 'Toiletries', type: 'expense', icon: '🧴', color: '#14b8a6' },
    { id: 'c_travel', name: 'Travel', type: 'expense', icon: '✈️', color: '#f97316' },
    { id: 'c_education', name: 'Education', type: 'expense', icon: '📚', color: '#6366f1' },
    { id: 'c_gifts', name: 'Gifts', type: 'expense', icon: '🎁', color: '#e11d48' },
    { id: 'c_salary', name: 'Salary', type: 'income', icon: '💰', color: '#10b981' },
    { id: 'c_freelance', name: 'Freelance', type: 'income', icon: '💼', color: '#3b82f6' },
    { id: 'c_investments', name: 'Investments', type: 'income', icon: '📈', color: '#14b8a6' },
    { id: 'c_gifts_in', name: 'Gifts', type: 'income', icon: '🎁', color: '#f59e0b' },
    { id: 'c_other_income', name: 'Other Income', type: 'income', icon: '✨', color: '#64748b' },
  ];

  const DEFAULT_ACCOUNTS = [
    { id: 'acc_cash', name: 'Cash', icon: '💵', currency: 'USD', openingBalance: 0, color: '#10b981' },
    { id: 'acc_card', name: 'Card', icon: '💳', currency: 'USD', openingBalance: 0, color: '#3b82f6' },
    { id: 'acc_savings', name: 'Savings', icon: '🏦', currency: 'USD', openingBalance: 0, color: '#f59e0b' },
  ];

  async function seedDefaults() {
    const [curCount, catCount, acctCount] = await Promise.all([count('currencies'), count('categories'), count('accounts')]);
    if (curCount === 0) {
      await replaceAll('currencies', (window.LF_CURRENCIES || []).map(([code, name, symbol, rate]) => ({ code, name, symbol, rate })));
    }
    if (catCount === 0) {
      await replaceAll('categories', DEFAULT_CATEGORIES.map((c) => Object.assign({}, c, { createdAt: Date.now() })));
    }
    if (acctCount === 0) {
      await replaceAll('accounts', DEFAULT_ACCOUNTS.map((a) => Object.assign({}, a, { createdAt: Date.now() })));
    }
    const s = await getSettings();
    const defaults = {
      firstRun: true, baseCurrency: 'USD', firstDayOfWeek: 1, firstDayOfMonth: 1,
      theme: 'system', autoLock: '5', name: '', pinHash: null, pinSalt: null,
    };
    const patch = {};
    Object.keys(defaults).forEach((k) => { if (s[k] === undefined) patch[k] = defaults[k]; });
    if (Object.keys(patch).length) await setSettings(patch);
  }

  async function resetAll() {
    for (const name of STORES) await clear(name);
    await seedDefaults();
  }

  window.LDB = {
    open, getAll, get, put, del, clear, count, replaceAll, putMany,
    getSettings, setSetting, setSettings, seedDefaults, resetAll,
    DEFAULT_CATEGORIES, DEFAULT_ACCOUNTS, STORES,
  };
})();
