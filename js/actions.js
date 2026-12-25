/* ============================================================
   LedgerFlow — actions, routing, backup/restore, boot
   ============================================================ */
(function () {
  'use strict';
  const LF = window.LF;
  const esc = LF.esc, ic = LF.icon, D = LF.dates;
  const actions = LF.actions = LF.actions || {};
  const changes = LF.change = LF.change || {};
  const inputs = LF.input = LF.input || {};

  const pad2 = (n) => String(n).padStart(2, '0');
  const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;
  const freshFilter = () => ({ search: '', type: 'all', accountId: 'all', categoryId: 'all' });
  let currentRoute = null;
  let searchTimer = null;

  /* ============ Routing ============ */
  function parseRoute() {
    const h = location.hash || '';
    if (h.indexOf('#/app') === 0) {
      const rest = h.slice(5).replace(/^\/+/, '').split('?')[0].replace(/\/+$/, '');
      const view = LF.views[rest] ? rest : 'overview';
      return { mode: 'app', view };
    }
    return { mode: 'landing', anchor: h.length > 1 && h.charAt(1) !== '/' ? decodeURIComponent(h.slice(1)) : '' };
  }

  LF.renderCurrentView = function () {
    if (!LF.ui.view || !LF.views[LF.ui.view]) LF.ui.view = 'overview';
    const view = LF.ui.view;
    const sb = document.getElementById('sidebar'), tb = document.getElementById('topbar');
    const bn = document.getElementById('bottom-nav'), v = document.getElementById('view');
    if (!v) return;
    if (sb) sb.innerHTML = LF.renderSidebar(view);
    if (tb) tb.innerHTML = LF.renderTopbar(view);
    if (bn) bn.innerHTML = LF.renderBottomNav(view);
    v.innerHTML = LF.views[view]();
    document.title = (LF.VIEW_META[view] ? LF.VIEW_META[view].title : 'Overview') + ' · LedgerFlow';
  };

  function maybeOnboard() {
    const s = LF.state.settings || {};
    if (s.firstRun === false || s.firstRun === 'false') return;
    if (LF._onboarded || LF.modalStack.length) return;
    LF._onboarded = true;
    if (typeof LF.openSetupModal === 'function') LF.openSetupModal();
  }

  function showApp(view, scroll) {
    const landing = document.getElementById('landing'), app = document.getElementById('app');
    if (landing) landing.hidden = true;
    if (app) app.hidden = false;
    if (view && LF.views[view]) LF.ui.view = view;
    LF.renderCurrentView();
    if (scroll) window.scrollTo(0, 0);
    maybeOnboard();
  }

  function applyRoute(scroll) {
    const r = parseRoute();
    if (r.mode === 'app') { showApp(r.view, scroll); return; }
    const landing = document.getElementById('landing'), app = document.getElementById('app');
    if (landing) landing.hidden = false;
    if (app) app.hidden = true;
    document.title = 'LedgerFlow — Money clarity, beautifully simple';
    if (r.anchor) {
      const target = document.getElementById(r.anchor);
      if (target) requestAnimationFrame(function () {
        try { target.scrollIntoView({ behavior: scroll ? 'smooth' : 'auto', block: 'start' }); } catch (e) {}
      });
    } else if (scroll) window.scrollTo(0, 0);
  }

  function onHashChange() {
    const r = parseRoute();
    const key = r.mode === 'app' ? 'app:' + r.view : 'landing:' + (r.anchor || '');
    if (key === currentRoute) return;
    currentRoute = key;
    LF.closeAllModals();
    applyRoute(true);
  }

  /* ============ Small helpers ============ */
  function closeTopModal() {
    const layer = LF.modalStack[LF.modalStack.length - 1];
    if (!layer) return;
    LF.closeModal();
    if (typeof layer._onDismiss === 'function') {
      try { Promise.resolve(layer._onDismiss()).catch(function () {}); } catch (e) {}
    }
  }

  function download(filename, content, mime) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename; a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
  }

  function csvCell(v) {
    const s = String(v == null ? '' : v);
    return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }

  function refreshTxList() {
    const list = document.getElementById('tx-list');
    const sum = document.getElementById('tx-summary');
    const txs = LF.filteredTxs();
    if (list) list.innerHTML = LF.renderTxListHTML(txs);
    if (sum) sum.innerHTML = LF.renderTxSummaryHTML(txs);
    const f = LF.ui.txFilter || {};
    const active = !!(f.search || (f.type && f.type !== 'all') || (f.accountId && f.accountId !== 'all') || (f.categoryId && f.categoryId !== 'all'));
    const clearBtn = document.getElementById('tx-clear-btn');
    if (clearBtn) clearBtn.hidden = !active;
  }

  /* ============ Theme, period, filters, misc UI ============ */
  actions['toggle-theme'] = async function () {
    const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    try {
      await LF.saveSetting('theme', next);
      if (parseRoute().mode === 'app') LF.renderCurrentView();
    } catch (err) { console.error(err); }
  };

  actions['set-theme'] = async function (el) {
    const v = ['light', 'dark', 'system'].indexOf(el.dataset.theme) !== -1 ? el.dataset.theme : 'system';
    try {
      await LF.saveSetting('theme', v);
      LF.renderCurrentView();
    } catch (err) { console.error(err); LF.toast('Could not change the theme', 'error'); }
  };

  actions['get-started'] = function () {
    if (parseRoute().mode === 'app') maybeOnboard();
    else location.hash = '#/app';
  };

  actions['open-more'] = function () {
    const hasPin = window.LFAuth && LFAuth.hasPin();
    const item = (href, icon, label) => '<a class="sheet-item" href="' + href + '">' + ic(icon) + '<span>' + label + '</span></a>';
    const html = LF.headHTML('More', 'Everything else in LedgerFlow')
      + '<div class="modal-body"><div class="sheet-grid">'
      + item('#/app/goals', 'target', 'Goals') + item('#/app/recurring', 'repeat', 'Recurring') + item('#/app/categories', 'grid', 'Categories')
      + item('#/app/accounts', 'wallet', 'Accounts') + item('#/app/budgets', 'gauge', 'Budgets') + item('#/app/settings', 'settings', 'Settings')
      + '</div><div class="modal-actions-inline" style="margin-top:14px">'
      + '<button type="button" class="btn btn-ghost btn-sm" data-action="toggle-theme">' + ic('sun') + 'Toggle theme</button>'
      + '<button type="button" class="btn btn-ghost btn-sm" data-action="export-json">' + ic('download') + 'Export backup</button>'
      + (hasPin ? '<button type="button" class="btn btn-ghost btn-sm" data-action="lock-now">' + ic('lock') + 'Lock app</button>'
        : '<button type="button" class="btn btn-ghost btn-sm" data-action="open-currencies">' + ic('globe') + 'Currencies</button>')
      + '</div></div>';
    LF.openModal(html, { panelClass: 'modal-sm', label: 'More' });
  };

  actions['set-period'] = function (el) {
    const p = el.dataset.period;
    if (['day', 'week', 'month', 'year', 'all'].indexOf(p) === -1) return;
    LF.ui.period = p; LF.ui.anchor = D.todayStr();
    LF.renderCurrentView();
  };
  actions['prev-period'] = function () {
    if (LF.ui.period === 'all') return;
    LF.ui.anchor = LF.shiftAnchor(LF.ui.period, LF.ui.anchor, -1);
    LF.renderCurrentView();
  };
  actions['next-period'] = function () {
    if (LF.ui.period === 'all') return;
    LF.ui.anchor = LF.shiftAnchor(LF.ui.period, LF.ui.anchor, 1);
    LF.renderCurrentView();
  };
  actions['today-period'] = function () { LF.ui.anchor = D.todayStr(); LF.renderCurrentView(); };
  actions['set-chart-mode'] = function (el) { LF.ui.chartMode = el.dataset.mode === 'income' ? 'income' : 'expense'; LF.renderCurrentView(); };

  actions['load-sample'] = async function () {
    const ok = await LF.loadSample();
    if (ok) { LF.renderCurrentView(); LF.toast('Sample data loaded — explore away!', 'success'); }
  };

  /* Transaction filters */
  inputs['tx-search'] = function (el) {
    LF.ui.txFilter.search = el.value;
    clearTimeout(searchTimer);
    searchTimer = setTimeout(function () { LF.ui.txLimit = 100; refreshTxList(); }, 140);
  };
  actions['tx-type-filter'] = function (el) {
    LF.ui.txFilter.type = el.dataset.type || 'all'; LF.ui.txLimit = 100; LF.renderCurrentView();
  };
  actions['tx-clear-filters'] = function () { LF.ui.txFilter = freshFilter(); LF.ui.txLimit = 100; LF.renderCurrentView(); };
  actions['tx-show-more'] = function () { LF.ui.txLimit = (LF.ui.txLimit || 100) + 100; refreshTxList(); };
  changes['tx-account-filter'] = function (el) { LF.ui.txFilter.accountId = el.value || 'all'; LF.ui.txLimit = 100; LF.renderCurrentView(); };
  changes['tx-cat-filter'] = function (el) { LF.ui.txFilter.categoryId = el.value || 'all'; LF.ui.txLimit = 100; LF.renderCurrentView(); };

  /* ============ Settings ============ */
  changes['save-name'] = async function (el) {
    const v = String(el.value || '').trim().slice(0, 40);
    el.value = v;
    try { await LF.saveSetting('name', v); LF.toast(v ? 'Name saved' : 'Name cleared', 'success'); }
    catch (err) { console.error(err); LF.toast('Could not save your name', 'error'); }
  };
  changes['set-base'] = async function (el) {
    const v = String(el.value || '');
    if (!LF.state.currencies.some((c) => c.code === v)) return;
    try { await LF.saveSetting('baseCurrency', v); LF.renderCurrentView(); LF.toast('Base currency set to ' + v, 'success'); }
    catch (err) { console.error(err); LF.toast('Could not change the base currency', 'error'); }
  };
  changes['set-week-start'] = async function (el) {
    const n = Math.min(6, Math.max(0, parseInt(el.value, 10) || 0));
    const names = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    try { await LF.saveSetting('firstDayOfWeek', n); LF.renderCurrentView(); LF.toast('Weeks now start on ' + names[n], 'success'); }
    catch (err) { console.error(err); LF.toast('Could not update the week start', 'error'); }
  };
  changes['set-month-start'] = async function (el) {
    const n = Math.min(28, Math.max(1, parseInt(el.value, 10) || 1));
    try { await LF.saveSetting('firstDayOfMonth', n); LF.renderCurrentView(); LF.toast('Months now start on day ' + n, 'success'); }
    catch (err) { console.error(err); LF.toast('Could not update the month start', 'error'); }
  };
  changes['set-autolock'] = async function (el) {
    try { await LFAuth.setAutoLock(el.value); LF.state.settings.autoLock = el.value; LF.toast('Auto-lock updated', 'success'); }
    catch (err) { console.error(err); LF.toast('Could not update auto-lock', 'error'); }
  };

  actions['lock-now'] = function () {
    if (!window.LFAuth || !LFAuth.hasPin()) { LF.toast('Set up a PIN first in Settings', 'info'); return; }
    LF.closeAllModals();
    LFAuth.lock();
  };

  actions['install-app'] = async function () {
    const p = LF._deferredInstall;
    if (p && typeof p.prompt === 'function') {
      try { p.prompt(); await p.userChoice; } catch (e) {}
      LF._deferredInstall = null;
      return;
    }
    LF.alert({
      title: 'Install LedgerFlow', icon: 'download',
      message: 'No install prompt is available right now. Look for <b>Install app</b> or <b>Add to Home Screen</b> in your browser menu — once installed, LedgerFlow opens offline like a native app.',
    });
  };

  /* ============ Backup: export ============ */
  actions['export-json'] = function () {
    try {
      const st = LF.state, s = st.settings || {};
      const payload = {
        app: 'LedgerFlow', version: 1, exportedAt: new Date().toISOString(),
        data: {
          transactions: st.transactions, accounts: st.accounts, categories: st.categories, currencies: st.currencies,
          budgets: st.budgets, goals: st.goals, recurring: st.recurring,
          settings: {
            baseCurrency: s.baseCurrency || 'USD', firstDayOfWeek: s.firstDayOfWeek, firstDayOfMonth: s.firstDayOfMonth,
            theme: s.theme || 'system', autoLock: s.autoLock || '5', name: s.name || '',
          },
        },
      };
      download('ledgerflow-backup-' + D.todayStr() + '.json', JSON.stringify(payload, null, 2), 'application/json');
      LF.toast('Backup exported (' + st.transactions.length + ' transactions)', 'success');
    } catch (err) { console.error(err); LF.toast('Could not export the backup', 'error'); }
  };

  actions['export-csv'] = function () {
    try {
      const st = LF.state;
      const txs = LF.sortTxs(st.transactions.slice()).reverse();
      const head = ['Date', 'Type', 'Amount', 'Currency', 'Account', 'To Account', 'Category', 'Note'];
      const lines = [head.join(',')];
      txs.forEach(function (t) {
        const acc = LF.account(t.accountId), to = LF.account(t.toAccountId), cat = LF.category(t.categoryId);
        lines.push([
          t.date, t.type, (Number(t.amount) || 0).toFixed(2), acc ? acc.currency : LF.baseCode(),
          acc ? acc.name : '', to ? to.name : '', cat ? cat.name : '', t.note || '',
        ].map(csvCell).join(','));
      });
      download('ledgerflow-transactions-' + D.todayStr() + '.csv', '\ufeff' + lines.join('\r\n'), 'text/csv;charset=utf-8');
      LF.toast('CSV exported (' + txs.length + ' rows)', 'success');
    } catch (err) { console.error(err); LF.toast('Could not export the CSV', 'error'); }
  };

  actions['import-json'] = function () { const f = document.getElementById('file-json'); if (f) { f.value = ''; f.click(); } };
  actions['import-csv'] = function () { const f = document.getElementById('file-csv'); if (f) { f.value = ''; f.click(); } };

  /* ============ Backup: import JSON ============ */
  function sanitizeBackup(raw) {
    const src = raw && raw.data && typeof raw.data === 'object' ? raw.data : raw;
    if (!src || typeof src !== 'object') return null;
    const arr = (x) => (Array.isArray(x) ? x.filter((o) => o && typeof o === 'object') : []);
    const num = (v) => { const n = Number(v); return isFinite(n) ? n : 0; };
    const str = (v, max) => String(v == null ? '' : v).slice(0, max || 200);
    const COLORS = LF.PICK_COLORS || ['#0f8f6b', '#3b82f6', '#f59e0b'];

    const accounts = arr(src.accounts).filter((a) => a.id && a.name).map(function (a, i) {
      return { id: str(a.id, 80), name: str(a.name, 40), currency: str(a.currency, 8) || 'USD', openingBalance: num(a.openingBalance),
        icon: str(a.icon, 8) || '💳', color: /^#[0-9a-f]{6}$/i.test(String(a.color)) ? a.color : COLORS[i % COLORS.length], createdAt: num(a.createdAt) || Date.now() };
    });
    const categories = arr(src.categories).filter((c) => c.id && c.name).map(function (c, i) {
      return { id: str(c.id, 80), name: str(c.name, 32), type: c.type === 'income' ? 'income' : 'expense',
        icon: str(c.icon, 8) || '🧾', color: /^#[0-9a-f]{6}$/i.test(String(c.color)) ? c.color : COLORS[i % COLORS.length], createdAt: num(c.createdAt) || Date.now() };
    });
    if (!accounts.length || !categories.length) return null;
    const databases = (window.LF_CURRENCIES || []).map(([code, name, symbol, rate]) => ({ code, name, symbol, rate }));
    const rateOf = new Map(databases.map((c) => [c.code, c.rate]));
    const currencies = arr(src.currencies).filter((c) => c.code && rateOf.has(String(c.code))).map(function (c) {
      return { code: String(c.code), name: str(c.name, 60) || String(c.code), symbol: str(c.symbol, 8) || String(c.code), rate: num(c.rate) > 0 ? num(c.rate) : rateOf.get(String(c.code)) };
    });
    const currencySet = new Set((currencies.length ? currencies : databases).map((c) => c.code));
    const accIds = new Set(accounts.map((a) => a.id)), catIds = new Set(categories.map((c) => c.id));
    const uids = new Set();
    const transactions = arr(src.transactions).map(function (t) {
      if (['expense', 'income', 'transfer'].indexOf(t.type) === -1) return null;
      if (!accIds.has(t.accountId) || !D.isDateStr(t.date)) return null;
      let id = str(t.id, 100) || LF.uid('tx'); if (uids.has(id)) id = LF.uid('tx'); uids.add(id);
      const row = { id, type: t.type, amount: round2(Math.abs(num(t.amount))), accountId: t.accountId, date: t.date,
        categoryId: t.type !== 'transfer' && catIds.has(t.categoryId) ? t.categoryId : null, note: str(t.note, 200), createdAt: num(t.createdAt) || Date.now() };
      if (t.type === 'transfer') {
        if (!accIds.has(t.toAccountId) || t.toAccountId === t.accountId) return null;
        row.toAccountId = t.toAccountId; row.toAmount = t.toAmount != null ? round2(Math.abs(num(t.toAmount))) : row.amount;
      }
      if (t.recurringId) row.recurringId = str(t.recurringId, 100);
      if (t.createdAt) row.createdAt = num(t.createdAt);
      return row;
    }).filter(Boolean);
    const now = Date.now();
    const budgets = arr(src.budgets).filter((b) => b.id && num(b.amount) > 0).map(function (b) {
      const kind = b.kind === 'category' && catIds.has(b.categoryId) ? 'category' : 'overall';
      return { id: str(b.id, 80), kind, categoryId: kind === 'category' ? b.categoryId : null, amount: round2(num(b.amount)),
        period: b.period === 'week' ? 'week' : 'month', createdAt: num(b.createdAt) || now };
    });
    const goals = arr(src.goals).filter((g) => g.id && g.name).map(function (g) {
      return { id: str(g.id, 80), name: str(g.name, 40), target: Math.max(0, round2(num(g.target))), saved: Math.max(0, round2(num(g.saved))),
        targetDate: D.isDateStr(g.targetDate) ? g.targetDate : null, icon: str(g.icon, 8) || '🎯',
        color: /^#[0-9a-f]{6}$/i.test(String(g.color)) ? g.color : '#0f8f6b', createdAt: num(g.createdAt) || now };
    });
    const recurring = arr(src.recurring).filter((r) => r.id && ['expense', 'income', 'transfer'].indexOf(r.type) !== -1 && num(r.amount) > 0 && accIds.has(r.accountId)).map(function (r) {
      const freq = ['daily', 'weekly', 'monthly', 'yearly', 'custom'].indexOf(r.frequency) !== -1 ? r.frequency : 'monthly';
      const nd = D.isDateStr(r.nextDate) ? r.nextDate : D.todayStr();
      const d = D.parseDate(nd);
      const row = { id: str(r.id, 100), type: r.type, amount: round2(Math.abs(num(r.amount))), accountId: r.accountId,
        toAccountId: r.type === 'transfer' && accIds.has(r.toAccountId) && r.toAccountId !== r.accountId ? r.toAccountId : null,
        categoryId: r.type !== 'transfer' && catIds.has(r.categoryId) ? r.categoryId : null, note: str(r.note, 80),
        frequency: freq, interval: Math.max(1, Math.min(999, parseInt(r.interval, 10) || 1)),
        unit: freq === 'custom' && ['day', 'week', 'month'].indexOf(r.unit) !== -1 ? r.unit : null,
        startDate: D.isDateStr(r.startDate) ? r.startDate : nd, anchorDay: parseInt(r.anchorDay, 10) || d.getDate(),
        anchorMonth: Number.isInteger(Number(r.anchorMonth)) ? Number(r.anchorMonth) : d.getMonth(),
        nextDate: nd, paused: !!r.paused, createdAt: num(r.createdAt) || now };
      if (row.type === 'transfer' && !row.toAccountId) return null;
      return row;
    });
    const sIn = src.settings && typeof src.settings === 'object' ? src.settings : {};
    const settings = {
      baseCurrency: currencySet.has(String(sIn.baseCurrency)) ? String(sIn.baseCurrency) : 'USD',
      firstDayOfWeek: Number.isInteger(Number(sIn.firstDayOfWeek)) ? Math.min(6, Math.max(0, Number(sIn.firstDayOfWeek))) : 1,
      firstDayOfMonth: Number.isInteger(Number(sIn.firstDayOfMonth)) ? Math.min(28, Math.max(1, Number(sIn.firstDayOfMonth))) : 1,
      theme: ['light', 'dark', 'system'].indexOf(sIn.theme) !== -1 ? sIn.theme : 'system',
      autoLock: ['immediate', '1', '5', '15', 'never'].indexOf(String(sIn.autoLock)) !== -1 ? String(sIn.autoLock) : '5',
      name: str(sIn.name, 40), firstRun: false, pinHash: null, pinSalt: null,
    };
    return { accounts, categories, currencies: currencies.length ? currencies : databases, transactions, budgets, goals, recurring, settings };
  }

  async function handleJsonFile(file) {
    let text;
    try { text = await file.text(); } catch (e) { LF.toast('Could not read that file', 'error'); return; }
    let raw;
    try { raw = JSON.parse(text); } catch (e) { LF.toast('That file is not valid JSON', 'error'); return; }
    const plan = sanitizeBackup(raw);
    if (!plan) { LF.toast('This does not look like a LedgerFlow backup (accounts and categories are required)', 'error'); return; }
    LF.confirm({
      title: 'Restore this backup?', danger: true, icon: 'upload', confirmLabel: 'Replace my data',
      message: 'This replaces everything currently in LedgerFlow with the backup: <b>' + plan.transactions.length + ' transactions</b>, '
        + plan.accounts.length + ' accounts, ' + plan.categories.length + ' categories, ' + plan.budgets.length + ' budgets, '
        + plan.goals.length + ' goals and ' + plan.recurring.length + ' recurring entries. Any PIN is removed. This cannot be undone.',
      onConfirm: async function () {
        try {
          await Promise.all([
            LDB.replaceAll('transactions', plan.transactions), LDB.replaceAll('accounts', plan.accounts),
            LDB.replaceAll('categories', plan.categories), LDB.replaceAll('currencies', plan.currencies),
            LDB.replaceAll('budgets', plan.budgets), LDB.replaceAll('goals', plan.goals), LDB.replaceAll('recurring', plan.recurring),
          ]);
          await LDB.clear('settings');
          await LDB.setSettings(plan.settings);
          await LDB.seedDefaults();
          await LF.loadState();
          LF.applyTheme();
          try { await LFAuth.refresh(); } catch (e) {}
          LF.ui.txLimit = 100;
          LF.renderCurrentView();
          LF.toast('Backup restored — ' + plan.transactions.length + ' transactions', 'success');
        } catch (err) { console.error(err); LF.toast('Could not restore the backup', 'error'); }
      },
    });
  }

  /* ============ Backup: import CSV ============ */
  function parseCSV(text) {
    text = String(text || '').replace(/^\uFEFF/, '');
    const rows = [];
    let row = [], field = '', inQ = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (inQ) {
        if (ch === '"') { if (text[i + 1] === '"') { field += '"'; i++; } else inQ = false; }
        else field += ch;
      } else if (ch === '"') inQ = true;
      else if (ch === ',') { row.push(field); field = ''; }
      else if (ch === '\n') { row.push(field); field = ''; rows.push(row); row = []; }
      else if (ch === '\r') { if (text[i + 1] !== '\n') { row.push(field); field = ''; rows.push(row); row = []; } }
      else field += ch;
    }
    if (field !== '' || row.length) { row.push(field); rows.push(row); }
    return rows.filter((r) => r.some((c) => String(c).trim() !== ''));
  }

  function normalizeCsvDate(s) {
    s = String(s || '').trim();
    let m = /^(\d{4})[-\/](\d{1,2})[-\/](\d{1,2})$/.exec(s);
    if (!m) { const t = /^(\d{4})-(\d{1,2})-(\d{1,2})[T ]/.exec(s); if (t) m = t; }
    if (!m) return null;
    const y = Number(m[1]), mo = Number(m[2]), da = Number(m[3]);
    if (mo < 1 || mo > 12 || da < 1 || da > 31) return null;
    return y + '-' + pad2(mo) + '-' + pad2(da);
  }

  async function handleCsvFile(file) {
    let text;
    try { text = await file.text(); } catch (e) { LF.toast('Could not read that file', 'error'); return; }
    const rows = parseCSV(text);
    if (rows.length < 2) { LF.toast('That CSV has no data rows', 'error'); return; }
    const header = {};
    rows[0].forEach(function (cell, i) { header[String(cell).toLowerCase().replace(/[^a-z]/g, '')] = i; });
    if (header.date == null || header.type == null || header.amount == null) {
      LF.toast('CSV needs a header row with at least Date, Type and Amount (plus Currency, Account, To Account, Category, Note)', 'error');
      return;
    }
    const st = LF.state;
    const base = LF.baseCode();
    const accIndex = new Map(st.accounts.map((a) => [String(a.name).toLowerCase(), a]));
    const catIndex = new Map(st.categories.map((c) => [c.type + '|' + String(c.name).toLowerCase(), c]));
    const newAccounts = [], newCategories = [], txs = [];
    let skipped = 0;
    const newAcc = function (name, cur) {
      const key = name.toLowerCase();
      let acc = accIndex.get(key);
      if (acc) return acc;
      acc = { id: LF.uid('acc'), name: name.slice(0, 40), currency: cur || base, openingBalance: 0, icon: '💳', color: LF.PICK_COLORS[(st.accounts.length + newAccounts.length) % LF.PICK_COLORS.length], createdAt: Date.now() };
      accIndex.set(key, acc); newAccounts.push(acc);
      return acc;
    };
    const newCat = function (name, type) {
      const key = type + '|' + name.toLowerCase();
      let cat = catIndex.get(key);
      if (cat) return cat;
      cat = { id: LF.uid('cat'), name: name.slice(0, 32), type, icon: type === 'income' ? '💰' : '🧾', color: LF.PICK_COLORS[(st.categories.length + newCategories.length + 3) % LF.PICK_COLORS.length], createdAt: Date.now() };
      catIndex.set(key, cat); newCategories.push(cat);
      return cat;
    };

    for (let r = 1; r < rows.length; r++) {
      const cells = rows[r];
      const get = function (key) {
        let idx = header[key];
        if (idx == null && key === 'toaccount') idx = header.to;
        if (idx == null) return '';
        return String(cells[idx] == null ? '' : cells[idx]).trim();
      };
      try {
        const date = normalizeCsvDate(get('date'));
        const type = get('type').toLowerCase();
        const rawAmt = get('amount').replace(/,/g, '').replace(/[^0-9.\-]/g, '');
        const amount = Math.abs(parseFloat(rawAmt));
        if (!date || ['expense', 'income', 'transfer'].indexOf(type) === -1 || !(amount > 0)) { skipped++; continue; }
        const accName = get('account');
        if (!accName) { skipped++; continue; }
        const curRaw = get('currency').toUpperCase();
        const curCode = st.currencies.some((c) => c.code === curRaw) ? curRaw : base;
        const note = get('note').slice(0, 200);
        let fromAcc, toAcc = null, cat = null, toAmount = null;
        if (type === 'transfer') {
          const toName = get('toaccount');
          if (!toName || toName.toLowerCase() === accName.toLowerCase()) { skipped++; continue; }
          fromAcc = newAcc(accName, curCode);
          toAcc = newAcc(toName, curCode);
          const rFrom = Number(LF.cur(fromAcc.currency).rate) || 1, rTo = Number(LF.cur(toAcc.currency).rate) || 1;
          toAmount = round2(amount * rTo / rFrom);
        } else {
          fromAcc = newAcc(accName, curCode);
          const catName = get('category');
          if (catName) cat = newCat(catName, type);
        }
        const tx = { id: LF.uid('tx'), type, amount: round2(amount), accountId: fromAcc.id, categoryId: cat ? cat.id : null, date, note, createdAt: Date.now() + r };
        if (type === 'transfer') { tx.toAccountId = toAcc.id; tx.toAmount = toAmount; }
        txs.push(tx);
      } catch (e) { skipped++; }
    }

    if (!txs.length) { LF.toast('No valid rows found — check Date (YYYY-MM-DD), Type, Amount and Account columns', 'error'); return; }
    const plan = { newAccounts, newCategories, txs, skipped };
    LF.confirm({
      title: 'Import ' + txs.length + ' transaction' + (txs.length === 1 ? '' : 's') + '?', icon: 'upload', confirmLabel: 'Import transactions',
      message: (skipped ? '<b>' + skipped + ' row' + (skipped === 1 ? '' : 's') + '</b> will be skipped because something was invalid. ' : '')
        + (newAccounts.length ? newAccounts.length + ' new account' + (newAccounts.length === 1 ? '' : 's') + ' and ' : '')
        + (newCategories.length ? newCategories.length + ' new categor' + (newCategories.length === 1 ? 'y' : 'ies') + ' will be created. ' : '')
        + 'Rows are added to your existing transactions on top of what you already have.',
      onConfirm: async function () {
        try {
          if (plan.newAccounts.length) await LDB.putMany('accounts', plan.newAccounts);
          if (plan.newCategories.length) await LDB.putMany('categories', plan.newCategories);
          await LDB.putMany('transactions', plan.txs);
          plan.newAccounts.forEach((a) => LF.state.accounts.push(a));
          plan.newCategories.forEach((c) => LF.state.categories.push(c));
          plan.txs.forEach((t) => LF.state.transactions.push(t));
          LF.ui.txLimit = 100;
          LF.renderCurrentView();
          LF.toast('Imported ' + plan.txs.length + ' transaction' + (plan.txs.length === 1 ? '' : 's') + (plan.skipped ? ' · ' + plan.skipped + ' skipped' : ''), 'success');
        } catch (err) { console.error(err); LF.toast('Could not import the transactions', 'error'); }
      },
    });
  }

  /* ============ Erase everything ============ */
  actions['erase-all'] = function () {
    LF.confirm({
      title: 'Erase everything?', danger: true, icon: 'trash', confirmLabel: 'Erase everything',
      message: 'This permanently deletes every transaction, account, category, budget, goal, recurring entry, currency rate and setting on this device — including your PIN. Export a backup first if you might want it back.',
      onConfirm: async function () {
        try {
          await LDB.resetAll();
          try { localStorage.removeItem('lf_last_account'); localStorage.removeItem('lf_theme'); } catch (e) {}
          await LF.loadState();
          LF.applyTheme();
          try { await LFAuth.refresh(); } catch (e) {}
          LF.ui = { view: 'overview', period: 'month', anchor: D.todayStr(), chartMode: 'expense', txLimit: 100, txFilter: freshFilter(), catTab: 'expense' };
          LF._onboarded = false;
          LF.closeAllModals();
          LF.toast('All data erased — starting fresh', 'success');
          if (parseRoute().mode === 'app') { location.hash = '#/'; currentRoute = 'landing:'; applyRoute(true); }
          else applyRoute(false);
        } catch (err) { console.error(err); LF.toast('Could not erase the data', 'error'); }
      },
    });
  };

  /* ============ Modal plumbing ============ */
  actions['modal-close'] = function () { closeTopModal(); };
  actions['modal-backdrop'] = function () { closeTopModal(); };
  actions['confirm-ok'] = function () {
    const layer = LF.modalStack[LF.modalStack.length - 1];
    if (!layer) return;
    LF.closeModal();
    const fn = layer._onConfirm;
    if (typeof fn === 'function') {
      Promise.resolve().then(fn).catch(function (err) { console.error(err); LF.toast('Something went wrong. Please try again.', 'error'); });
    }
  };

  /* ============ Lock callbacks ============ */
  LF.onLock = function () {
    LF.closeAllModals();
    LF.tx = null;
  };
  LF.onUnlock = function () {
    if (parseRoute().mode === 'app') LF.renderCurrentView();
    const pending = LF._pendingAction;
    LF._pendingAction = null;
    if (pending) LF.openAddModal(pending);
  };

  /* ============ Event wiring ============ */
  function wire() {
    document.addEventListener('click', function (e) {
      const link = e.target.closest && e.target.closest('.modal-layer a[href^="#/app"]');
      if (link) { LF.closeAllModals(); return; }
      const el = e.target.closest ? e.target.closest('[data-action]') : null;
      if (!el || el.disabled) return;
      const name = el.dataset.action;
      const fn = actions[name];
      if (!fn) { console.warn('LedgerFlow: unknown action "' + name + '"'); return; }
      if (el.tagName === 'A') e.preventDefault();
      try {
        const res = fn(el, e);
        if (res && typeof res.catch === 'function') res.catch(function (err) { console.error(err); LF.toast('Something went wrong. Please try again.', 'error'); });
      } catch (err) { console.error(err); LF.toast('Something went wrong. Please try again.', 'error'); }
    });

    document.addEventListener('submit', function (e) {
      const form = e.target.closest ? e.target.closest('form[data-form]') : null;
      if (!form) return;
      e.preventDefault();
      const fn = LF.forms[form.dataset.form];
      if (!fn) return;
      const submitter = e.submitter || form.querySelector('[type="submit"]');
      if (submitter) submitter.disabled = true;
      Promise.resolve().then(function () { return fn(form, submitter); })
        .catch(function (err) {
          console.error(err);
          if (typeof LF.showFormError === 'function' && form.querySelector('[data-form-error]')) LF.showFormError('Something went wrong. Please try again.');
          else LF.toast('Something went wrong. Please try again.', 'error');
        })
        .then(function () { if (submitter && document.contains(submitter)) submitter.disabled = false; });
    });

    document.addEventListener('input', function (e) {
      const el = e.target.closest ? e.target.closest('[data-input]') : null;
      if (!el) return;
      const top = LF.modalStack[LF.modalStack.length - 1];
      if (top && top.querySelector('.tx-modal-panel') && LF.txEvents && typeof LF.txEvents.input === 'function') {
        try { LF.txEvents.input(el, e); } catch (err) { console.error(err); }
        return;
      }
      const fn = inputs[el.dataset.input];
      if (fn) { try { fn(el, e); } catch (err) { console.error(err); } }
    });

    document.addEventListener('change', function (e) {
      const el = e.target.closest ? e.target.closest('[data-change]') : null;
      if (!el) return;
      const top = LF.modalStack[LF.modalStack.length - 1];
      if (top && top.querySelector('.tx-modal-panel') && LF.txEvents) {
        try { LF.txEvents.change(el); } catch (err) { console.error(err); }
        return;
      }
      const key = el.dataset.change;
      const fn = actions[key] || changes[key];
      if (!fn) return;
      try {
        const res = fn(el, e);
        if (res && typeof res.catch === 'function') res.catch(function (err) { console.error(err); LF.toast('Something went wrong. Please try again.', 'error'); });
      } catch (err) { console.error(err); }
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && LF.modalStack.length) { e.preventDefault(); closeTopModal(); }
    });

    window.addEventListener('hashchange', onHashChange);

    const fj = document.getElementById('file-json');
    if (fj) fj.addEventListener('change', function () {
      const f = fj.files && fj.files[0]; fj.value = '';
      if (f) handleJsonFile(f);
    });
    const fc = document.getElementById('file-csv');
    if (fc) fc.addEventListener('change', function () {
      const f = fc.files && fc.files[0]; fc.value = '';
      if (f) handleCsvFile(f);
    });

    window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); LF._deferredInstall = e; });
    window.addEventListener('appinstalled', function () { LF._deferredInstall = null; LF.toast('LedgerFlow installed', 'success'); if (parseRoute().mode === 'app') LF.renderCurrentView(); });

    if (window.matchMedia) {
      try {
        const mq = window.matchMedia('(prefers-color-scheme: dark)');
        const onChange = function () { if ((LF.state.settings.theme || 'system') === 'system') { LF.applyTheme(); if (parseRoute().mode === 'app') LF.renderCurrentView(); } };
        if (mq.addEventListener) mq.addEventListener('change', onChange); else if (mq.addListener) mq.addListener(onChange);
      } catch (e) {}
    }
  }

  /* ============ Startup shortcut (?action=expense|income|transfer) ============ */
  function handleStartupAction() {
    let action = null;
    try {
      const params = new URLSearchParams(location.search || '');
      action = params.get('action');
      if (action) history.replaceState(null, '', location.pathname + location.hash);
    } catch (e) {}
    if (['expense', 'income', 'transfer'].indexOf(action) === -1) return;
    if (parseRoute().mode !== 'app') return;
    if (window.LFAuth && LFAuth.isLocked()) { LF._pendingAction = action; return; }
    LF.openAddModal(action);
  }

  function registerSW() {
    if (!('serviceWorker' in navigator)) return;
    if (!/^https?:$/.test(location.protocol)) return;
    try { navigator.serviceWorker.register('./sw.js').catch(function (err) { console.warn('SW registration failed', err); }); } catch (e) {}
  }

  /* ============ Boot ============ */
  async function boot() {
    let dbError = null;
    try { await LDB.open(); await LDB.seedDefaults(); }
    catch (err) { dbError = err; console.error('LedgerFlow DB init failed', err); }
    try { await LF.loadState(); } catch (err) { console.error('Could not load state', err); }
    try { await LF.processRecurring(); } catch (err) { console.error('Recurring processing failed', err); }
    LF.ui.txFilter = freshFilter();
    LF.ui.txLimit = 100;
    if (!LF.ui.catTab) LF.ui.catTab = 'expense';
    LF.applyTheme();
    try { await LFAuth.init(); } catch (err) { console.error('Auth init failed', err); }
    wire();
    const r = parseRoute();
    currentRoute = r.mode === 'app' ? 'app:' + r.view : 'landing:' + (r.anchor || '');
    applyRoute(false);
    registerSW();
    handleStartupAction();
    LF.ready = true;
    if (dbError) {
      LF.toast('Local storage is unavailable in this browser — changes may not be saved.', 'error');
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
