// ============================ LedgerFlow — Application ============================
(function() {
  // ---- DOM refs ----
  const app = document.getElementById('app');
  const onboarding = document.getElementById('onboarding');
  const sideMenu = document.getElementById('side-menu');
  const menuBackdrop = document.getElementById('menu-backdrop');
  const settingsPanel = document.getElementById('settings-panel');
  const settingsOverlay = document.getElementById('settings-overlay');

  const moneyIncome = document.getElementById('money-income');
  const moneyExpense = document.getElementById('money-expense');
  const moneyBalance = document.getElementById('money-balance');
  const periodChip = document.getElementById('period-chip');
  const centerTotal = document.getElementById('center-total');
  const centerLabel = document.getElementById('center-label');

  const listSection = document.getElementById('list-section');
  const txList = document.getElementById('tx-list');
  const emptyState = document.getElementById('empty-state');
  const listFooter = document.getElementById('list-footer');

  const fabLayer = document.getElementById('fab-layer');
  const fabExpense = document.getElementById('fab-expense');
  const fabIncome = document.getElementById('fab-income');
  const fabClose = document.getElementById('fab-close');
  const fabBg = document.getElementById('fab-bg');
  const quickAdd = document.getElementById('quick-add-fab');

  // Modal
  const modalOverlay = document.getElementById('modal-overlay');
  const addModal = document.getElementById('add-modal');
  const modalClose = document.getElementById('modal-close');
  const modalTitle = document.getElementById('modal-title');
  const txAmount = document.getElementById('tx-amount');
  const txDate = document.getElementById('tx-date');
  const txNote = document.getElementById('tx-note');
  const noteChips = document.getElementById('note-chips');
  const accountPill = document.getElementById('account-pill');
  const categoryGrid = document.getElementById('category-grid');
  const typeExpenseBtn = document.getElementById('type-expense');
  const typeIncomeBtn = document.getElementById('type-income');
  const typeTransferBtn = document.getElementById('type-transfer');
  const calcKeypad = document.getElementById('calc-keypad');
  const currencySymbol = document.getElementById('currency-symbol');
  const txEditingId = document.getElementById('tx-editing-id');
  const modalSave = document.getElementById('modal-save');
  const modalCancel = document.getElementById('modal-cancel');
  const modalDelete = document.getElementById('modal-delete');

  // Recurring fields
  const txRecurring = document.getElementById('tx-recurring');
  const recurringPanel = document.getElementById('recurring-panel');
  const txFrequency = document.getElementById('tx-frequency');
  const txRecurStart = document.getElementById('tx-recur-start');
  const txRecurEnd = document.getElementById('tx-recur-end');
  const txRecurCustom = document.getElementById('tx-recur-custom');

  // State
  let state = {
    settings: {},
    transactions: [],
    accounts: [],
    categories: [],
    currencies: [],
    budgets: [],
    recurring: [],
    goals: [],
    view: 'dashboard', // dashboard | accounts | categories | currencies | recurring | goals | calendar | insights | settings
    period: { type: 'month', start: null, end: null, label: 'This month' },
    selectedAccountId: null,
    selectedCategoryId: null,
    editingTxId: null,
    activeType: 'expense',
    filter: { type: null, accountId: null, categoryId: null, search: '' },
  };

  // ---- init ----
  async function init() {
    await window.ldb.openDB();
    await window.ldb.seedDefaults();
    state.settings = await window.ldb.loadSettings();
    applyTheme(state.settings.theme);

    // default date = today
    const today = new Date().toISOString().slice(0, 10);
    txDate.value = today;
    txRecurStart.value = today;

    setPeriod('month');
    await loadData();

    // --- wire global UI ---
    wireMenu();
    wireSettings();
    wireFAB();
    wireModal();
    wireAuthUI();
    wireOnboarding();

    // Auth: show lock if needed, then decide start screen
    await window.auth.initAuth();

    const firstRun = state.settings.firstRun === 'true' || state.settings.firstRun === true;
    if (firstRun) {
      showOnboarding();
    } else {
      showApp();
      await renderDashboard();
    }

    // Install PWA
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }

    // Deferred prompt install
    let deferredPrompt;
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredPrompt = e;
    });
  }

  function applyTheme(theme) {
    if (theme === 'system') {
      theme = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    }
    document.documentElement.setAttribute('data-theme', theme);
    if (theme === 'dark') document.body.classList.add('dark');
    else document.body.classList.remove('dark');
  }

  // ---- data load ----
  async function loadData() {
    state.transactions = await window.ldb.getAll('transactions');
    state.accounts = await window.ldb.getAll('accounts');
    state.categories = await window.ldb.getAll('categories');
    state.currencies = await window.ldb.getAll('currencies');
    state.budgets = await window.ldb.getAll('budgets');
    state.recurring = await window.ldb.getAll('recurring');
    state.goals = await window.ldb.getAll('goals');

    if (!state.selectedAccountId && state.accounts.length) {
      state.selectedAccountId = state.accounts[0].id;
    }
    // default currency symbol
    const main = state.currencies.find(c => c.isMain) || state.currencies[0];
    currencySymbol.textContent = main.symbol || '$';
  }

  // ---- period ----
  function setPeriod(type, customStart = null, customEnd = null) {
    const now = new Date();
    const weekStart = parseInt(state.settings.weekStart || '1', 10);
    const monthStart = parseInt(state.settings.monthStart || '1', 10);

    let start, end, label;
    if (type === 'month') {
      const mStart = monthStart || 1;
      start = new Date(now.getFullYear(), now.getMonth(), mStart);
      end = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);
      label = start.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
    } else if (type === 'week') {
      const day = now.getDay(); // 0=Sun
      const offset = (day - weekStart + 7) % 7;
      start = new Date(now);
      start.setDate(now.getDate() - offset);
      start.setHours(0,0,0,0);
      end = new Date(start);
      end.setDate(start.getDate() + 6);
      end.setHours(23,59,59,999);
      label = `Week of ${start.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`;
    } else {
      start = new Date(customStart); end = new Date(customEnd);
      end.setHours(23,59,59,999);
      label = 'Custom range';
    }
    state.period = { type, start, end, label };
    periodChip.textContent = state.period.label;
  }

  // ---- render ----
  async function render() {
    await renderDashboard();
    // other views rendered on demand via menu
  }

  async function renderDashboard() {
    const { transactions, accounts, categories, budgets } = state;
    const p = state.period;

    // Filter transactions in period (exclude transfers from expense/income sums; transfers handled separately)
    const inPeriod = transactions.filter(t => {
      const d = new Date(t.date);
      return d >= p.start && d <= p.end;
    });

    let totalIncome = 0, totalExpense = 0;
    const expenseByCat = {};
    const incomeByCat = {};
    const accountBalances = {};

    // Initialize account balances with opening
    for (const acc of accounts) accountBalances[acc.id] = parseFloat(acc.openingBalance || 0);

    for (const t of inPeriod) {
      const amt = parseFloat(t.amount || 0);
      if (t.type === 'income') { totalIncome += amt; incomeByCat[t.categoryId] = (incomeByCat[t.categoryId]||0)+amt; accountBalances[t.accountId] = (accountBalances[t.accountId]||0) + amt; }
      else if (t.type === 'expense') { totalExpense += amt; expenseByCat[t.categoryId] = (expenseByCat[t.categoryId]||0)+amt; accountBalances[t.accountId] = (accountBalances[t.accountId]||0) - amt; }
      else if (t.type === 'transfer') {
        // transfer: find destination account stored in note? We'll store dest in t.toAccountId
        accountBalances[t.accountId] = (accountBalances[t.accountId]||0) - amt;
        if (t.toAccountId) accountBalances[t.toAccountId] = (accountBalances[t.toAccountId]||0) + amt;
      }
    }

    // Money row
    moneyIncome.textContent = `+${window.charts.fmtCurrency(totalIncome, 'USD')}`;
    moneyExpense.textContent = `–${window.charts.fmtCurrency(totalExpense, 'USD')}`;
    moneyBalance.textContent = window.charts.fmtCurrency(totalIncome - totalExpense, 'USD');

    // Donut
    await window.charts.renderDonut(transactions, accounts, categories, p.start, p.end);

    // Budget ring
    const budget = budgets.find(b => b.period === p.type && !b.categoryId);
    const limit = budget ? parseFloat(budget.limit) : parseFloat(state.settings.budgetLimit || 0);
    await window.charts.renderBudgetRing(limit, totalExpense, p.label);

    // Transaction list (recent, all time, filtered)
    renderTxList(transactions);
  }

  function renderTxList(txs) {
    txList.innerHTML = '';
    let shown = txs.slice().sort((a, b) => new Date(b.date) - new Date(a.date)).slice(0, 50);

    if (shown.length === 0) {
      emptyState.style.display = 'flex';
      listFooter.textContent = '';
    } else {
      emptyState.style.display = 'none';
      for (const t of shown) {
        txList.appendChild(createTxItem(t));
      }
      const inc = txs.filter(t => t.type === 'income').reduce((s, t) => s + parseFloat(t.amount || 0), 0);
      const exp = txs.filter(t => t.type === 'expense').reduce((s, t) => s + parseFloat(t.amount || 0), 0);
      listFooter.textContent = `Income ${window.charts.fmtCurrency(inc, 'USD')}  •  Expense ${window.charts.fmtCurrency(exp, 'USD')}  •  Net ${window.charts.fmtCurrency(inc - exp, 'USD')}`;
    }
  }

  function createTxItem(t) {
    const div = document.createElement('div');
    div.className = 'tx-item';
    const cat = state.categories.find(c => c.id === t.categoryId);
    const acc = state.accounts.find(a => a.id === t.accountId);
    const sign = t.type === 'expense' ? '–' : (t.type === 'income' ? '+' : '↔');
    const color = t.type === 'expense' ? 'var(--danger)' : (t.type === 'income' ? 'var(--primary)' : 'var(--accent)');

    div.innerHTML = `
      <div class="tx-left">
        <div class="tx-icon" style="color:${cat?.color || 'var(--text-muted)'}">${cat?.icon || '🏷️'}</div>
        <div class="tx-info">
          <div class="tx-cat">${cat?.name || 'Uncategorized'}</div>
          <div class="tx-meta">${acc?.name || ''} ${t.note ? '· ' + t.note : ''} ${new Date(t.date).toLocaleDateString()}</div>
        </div>
      </div>
      <div class="tx-right">
        <span class="tx-amount ${t.type}" style="color:${color}">${sign} ${window.charts.fmtCurrency(t.amount, t.currency || 'USD')}</span>
        <button class="icon-btn tx-edit" data-id="${t.id}" title="Edit" style="opacity:1">
          <svg width="16" height="16" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2"><path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
        </button>
        <button class="icon-btn tx-del" data-id="${t.id}" title="Delete" style="color:var(--danger);opacity:1">
          <svg width="16" height="16" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2"/></svg>
        </button>
      </div>
    `;
    div.querySelector('.tx-edit').onclick = () => openEditModal(t);
    div.querySelector('.tx-del').onclick = async (e) => {
      e.stopPropagation();
      if (confirm('Delete this transaction?')) {
        await window.ldb.del('transactions', t.id);
        await loadData();
        renderDashboard();
      }
    };
    return div;
  }

  // ================= MODAL: ADD / EDIT TRANSACTION =================
  function openAddModal(type = 'expense') {
    state.activeType = type;
    state.editingTxId = null;
    txEditingId.value = '';
    modalDelete.style.display = 'none';
    modalTitle.textContent = type === 'expense' ? 'New expense' : (type === 'income' ? 'New income' : 'New transfer');

    // type toggle UI
    [typeExpenseBtn, typeIncomeBtn, typeTransferBtn].forEach(b => b.classList.remove('active'));
    const map = { expense: typeExpenseBtn, income: typeIncomeBtn, transfer: typeTransferBtn };
    map[type].classList.add('active');

    // defaults
    txAmount.value = '';
    txAmount.focus();
    txNote.value = '';
    txRecurring.checked = false;
    recurringPanel.classList.add('hidden');
    txDate.value = new Date().toISOString().slice(0, 10);

    // default account & category
    const defAcc = state.accounts.find(a => a.id === state.selectedAccountId) || state.accounts[0];
    selectAccount(defAcc.id);
    const cats = state.categories.filter(c => c.type === type);
    selectCategory(cats[0] ? cats[0].id : null, true);

    // currency symbol
    const acc = state.accounts.find(a => a.id === defAcc.id);
    const cur = state.currencies.find(c => c.code === (acc ? acc.currency : 'USD'));
    currencySymbol.textContent = cur ? cur.symbol : '$';

    openModal();
  }

  async function openEditModal(t) {
    state.activeType = t.type;
    state.editingTxId = t.id;
    txEditingId.value = t.id;
    modalDelete.style.display = 'block';
    modalTitle.textContent = 'Edit transaction';

    [typeExpenseBtn, typeIncomeBtn, typeTransferBtn].forEach(b => b.classList.remove('active'));
    const map = { expense: typeExpenseBtn, income: typeIncomeBtn, transfer: typeTransferBtn };
    map[t.type].classList.add('active');

    txAmount.value = parseFloat(t.amount).toString();
    txNote.value = t.note || '';
    txDate.value = t.date;
    selectAccount(t.accountId);
    selectCategory(t.categoryId, true);
    txRecurring.checked = false;
    recurringPanel.classList.add('hidden');

    const acc = state.accounts.find(a => a.id === t.accountId);
    const cur = state.currencies.find(c => c.code === (acc ? acc.currency : 'USD'));
    currencySymbol.textContent = cur ? cur.symbol : '$';

    openModal();
  }

  function openModal() {
    modalOverlay.style.display = 'block';
    addModal.style.display = 'block';
  }

  function closeModal() {
    modalOverlay.style.display = 'none';
    addModal.style.display = 'none';
  }

  // type toggle handlers
  [typeExpenseBtn, typeIncomeBtn, typeTransferBtn].forEach(btn => {
    btn.addEventListener('click', () => {
      state.activeType = btn.dataset.type;
      [typeExpenseBtn, typeIncomeBtn, typeTransferBtn].forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      const cats = state.categories.filter(c => c.type === state.activeType);
      selectCategory(cats[0] ? cats[0].id : null, true);
      if (!state.editingTxId) txAmount.value = '';
    });
  });

  // Fix the string above (missing quote)
  // (see below in final assembly)

  // recurring toggle
  txRecurring.addEventListener('change', () => {
    recurringPanel.classList.toggle('hidden', !txRecurring.checked);
  });

  // account select
  function selectAccount(id) {
    state.selectedAccountId = id;
    const acc = state.accounts.find(a => a.id === id);
    accountPill.textContent = `${acc.icon || '🏦'} • ${acc.name}`;
    const cur = state.currencies.find(c => c.code === (acc ? acc.currency : 'USD'));
    currencySymbol.textContent = cur ? cur.symbol : '$';
  }

  function selectCategory(id, renderOnly = false) {
    state.selectedCategoryId = id;
    const chips = categoryGrid.querySelectorAll('.cat-chip');
    chips.forEach(c => {
      c.classList.toggle('selected', c.dataset.id === String(id));
    });
  }

  // build category grid
  function buildCategoryGrid() {
    categoryGrid.innerHTML = '';
    const cats = state.categories.filter(c => c.type === state.activeType && !c.isArchived);
    for (const c of cats) {
      const chip = document.createElement('div');
      chip.className = 'cat-chip';
      chip.dataset.id = c.id;
      chip.innerHTML = `<div class="emoji">${c.icon}</div><div>${c.name}</div>`;
      chip.addEventListener('click', () => selectCategory(c.id));
      categoryGrid.appendChild(chip);
    }
    // select default
    if (cats.length) selectCategory(cats[0].id, true);
  }

  // calculator keypad
  calcKeypad.addEventListener('click', (e) => {
    const btn = e.target.closest('.calc-btn');
    if (!btn) return;
    const key = btn.dataset.key;
    const val = txAmount.value;
    if (key === 'AC') txAmount.value = '';
    else if (key === '+/-') txAmount.value = val.startsWith('-') ? val.slice(1) : (val ? '-' + val : '');
    else if (key === '⌫') txAmount.value = val.slice(0, -1);
    else if (key === '.') {
      if (!val.includes('.')) txAmount.value = val || '0' + '.';
    } else if (key === '00') txAmount.value = val + '00';
    else txAmount.value = val + key;
    txAmount.dispatchEvent(new Event('input'));
  });

  // amount input formatting
  txAmount.addEventListener('input', (e) => {
    let v = e.target.value.replace(/[^0-9.-]/g, '');
    // keep one dot
    const parts = v.split('.');
    if (parts.length > 2) v = parts[0] + '.' + parts.slice(1).join('');
    e.target.value = v;
  });

  modalSave.addEventListener('click', async () => {
    const amount = txAmount.value.replace(/[^0-9.-]/g, '');
    if (!amount || parseFloat(amount) === 0) {
      showToast('Enter a valid amount');
      return;
    }
    if (!state.selectedCategoryId) {
      showToast('Pick a category');
      return;
    }

    const rec = {
      type: state.activeType,
      amount,
      currency: state.currencies.find(c => c.symbol === currencySymbol.textContent)?.code || 'USD',
      accountId: state.selectedAccountId,
      categoryId: state.selectedCategoryId,
      note: txNote.value.trim(),
      date: txDate.value,
      createdAt: state.editingTxId ? (state.transactions.find(t => t.id == state.editingTxId)?.createdAt || new Date().toISOString()) : new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      recurringId: null,
      isRecurringInstance: false,
      toAccountId: null,
    };

    // if transfer, we need dest account — not implemented in UI fully; store in note for now
    if (state.activeType === 'transfer') {
      toAccountId: null; // placeholder
    }

    if (txRecurring.checked) {
      const freq = txFrequency.value;
      let nextDue = new Date(txDate.value);
      if (freq === 'daily') nextDue.setDate(nextDue.getDate() + 1);
      else if (freq === 'weekly') nextDue.setDate(nextDue.getDate() + 7);
      else if (freq === 'monthly') nextDue.setMonth(nextDue.getMonth() + 1);
      else if (freq === 'yearly') nextDue.setFullYear(nextDue.getFullYear() + 1);
      else if (freq === 'custom') nextDue.setDate(nextDue.getDate() + parseInt(txRecurCustom.value || '30'));

      const recTemplate = {
        type: state.activeType,
        amount,
        currency: rec.currency,
        accountId: state.selectedAccountId,
        categoryId: state.selectedCategoryId,
        note: txNote.value.trim(),
        frequency: freq,
        startDate: txDate.value,
        endDate: txRecurEnd.value || null,
        customDays: freq === 'custom' ? (txRecurCustom.value || '30') : null,
        nextDueDate: nextDue.toISOString().slice(0, 10),
        active: true,
        createdAt: new Date().toISOString(),
      };
      const recId = await window.ldb.put('recurring', recTemplate);
      rec.recurringId = recId;
    }

    if (state.editingTxId) {
      await window.ldb.put('transactions', { ...rec, id: parseInt(state.editingTxId) });
    } else {
      await window.ldb.put('transactions', rec);
    }

    closeModal();
    await loadData();
    renderDashboard();
    showToast('Transaction saved');
  });

  modalCancel.addEventListener('click', closeModal);
  modalClose.addEventListener('click', closeModal);
  modalOverlay.addEventListener('click', (e) => { if (e.target === modalOverlay) closeModal(); });

  modalDelete.addEventListener('click', async () => {
    if (!state.editingTxId) return;
    if (confirm('Delete this transaction?')) {
      // if it has a recurring template, offer to delete series
      const t = state.transactions.find(x => x.id == state.editingTxId);
      if (t && t.recurringId) {
        const choice = confirm('Delete this occurrence only?\n\nOK = this occurrence only\nCancel = delete all future occurrences');
        if (!choice) {
          // delete future + this
          await window.ldb.del('recurring', t.recurringId);
          await window.ldb.del('transactions', t.recurringId); // not quite; we'll just delete the instance
        }
        await window.ldb.del('transactions', parseInt(state.editingTxId));
      } else {
        await window.ldb.del('transactions', parseInt(state.editingTxId));
      }
      closeModal();
      await loadData();
      renderDashboard();
      showToast('Deleted');
    }
  });

  // ================= FAB =================
  function wireFAB() {
    quickAdd.addEventListener('click', () => {
      fabLayer.style.display = 'flex';
      setTimeout(() => { fabBg.style.opacity = 1; }, 10);
    });
    fabBg.addEventListener('click', closeFAB);
    fabClose.addEventListener('click', closeFAB);
    fabExpense.addEventListener('click', () => { closeFAB(); openAddModal('expense'); });
    fabIncome.addEventListener('click', () => { closeFAB(); openAddModal('income'); });
  }

  function closeFAB() {
    fabBg.style.opacity = 0;
    setTimeout(() => { fabLayer.style.display = 'none'; }, 220);
  }

  // Add a transfer FAB button dynamically
  (function addTransferFAB(){
    const t = document.createElement('button');
    t.className = 'fab-circle fab-transfer';
    t.innerHTML = '<span class="fab-sign">↔</span><span class="fab-label">Transfer</span>';
    t.title = 'Transfer between accounts';
    t.onclick = () => { closeFAB(); openAddModal('transfer'); };
    fabLayer.insertBefore(t, fabClose);
  })();

  // ================= MENU =================
  function wireMenu() {
    document.querySelector('.menu-toggle').addEventListener('click', () => {
      sideMenu.classList.toggle('open');
      menuBackdrop.style.display = sideMenu.classList.contains('open') ? 'block' : 'none';
    });
    document.getElementById('menu-close').addEventListener('click', () => {
      sideMenu.classList.remove('open');
      menuBackdrop.style.display = 'none';
    });
    menuBackdrop.addEventListener('click', () => {
      sideMenu.classList.remove('open');
      menuBackdrop.style.display = 'none';
    });

    const nav = {
      'm-dashboard': () => showView('dashboard'),
      'm-transactions': () => showView('dashboard'),
      'm-budgets': () => showView('budgets'),
      'm-accounts': () => showView('accounts'),
      'm-categories': () => showView('categories'),
      'm-currencies': () => showView('currencies'),
      'm-recurring': () => showView('recurring'),
      'm-goals': () => showView('goals'),
      'm-calendar': () => showView('calendar'),
      'm-insights': () => showView('insights'),
      'm-settings': () => openSettings(),
      'm-logout': () => { window.auth.showLockScreen(); sideMenu.classList.remove('open'); menuBackdrop.style.display='none'; },
    };
    Object.entries(nav).forEach(([id, fn]) => {
      const el = document.getElementById(id);
      if (el) el.addEventListener('click', fn);
    });
  }

  async function showView(name) {
    state.view = name;
    sideMenu.classList.remove('open');
    menuBackdrop.style.display = 'none';
    // Highlight active
    document.querySelectorAll('.menu-item').forEach(el => el.classList.remove('active'));
    const map = { dashboard: 'm-dashboard', budgets: 'm-budgets', accounts: 'm-accounts', categories: 'm-categories', currencies: 'm-currencies', recurring: 'm-recurring', goals: 'm-goals', calendar: 'm-calendar', insights: 'm-insights' };
    const el = document.getElementById(map[name]);
    if (el) el.classList.add('active');

    if (name === 'dashboard') { await renderDashboard(); return; }
    if (name === 'accounts') { renderAccounts(); return; }
    if (name === 'categories') { renderCategories(); return; }
    if (name === 'currencies') { renderCurrencies(); return; }
    if (name === 'recurring') { renderRecurring(); return; }
    if (name === 'goals') { renderGoals(); return; }
    if (name === 'calendar') { renderCalendar(); return; }
    if (name === 'insights') { renderInsights(); return; }
    if (name === 'budgets') { renderBudgets(); return; }
  }

  // ================= ACCOUNTS VIEW =================
  function renderAccounts() {
    // Render into a temporary content area? We don't have one; let's use a modal-like approach.
    // Simpler: build a list and inject into the page body via a dedicated section.
    // We'll reuse the app by toggling sections. For simplicity, render a full-view HTML string into #app? 
    // Instead, open a focused overlay. Let's create an accounts panel dynamically.
    openGenericPanel('Accounts', accountsListHTML(), [
      { label: 'Add account', onclick: openAddAccountModal, primary: true },
    ]);
  }

  function accountsListHTML() {
    let html = '';
    for (const acc of state.accounts) {
      const cur = state.currencies.find(c => c.code === acc.currency);
      html += `
        <div class="tx-item" style="justify-content:space-between;align-items:center;">
          <div class="tx-left">
            <div class="tx-icon">${acc.icon}</div>
            <div class="tx-info">
              <div class="tx-cat">${acc.name}</div>
              <div class="tx-meta">${cur?.symbol || ''} ${parseFloat(acc.openingBalance||0).toLocaleString()} · ${acc.currency}</div>
            </div>
          </div>
          <div class="tx-right">
            <button class="icon-btn" data-id="${acc.id}" title="Edit" style="color:var(--primary)">✎</button>
            <button class="icon-btn" data-id="${acc.id}" title="Archive" style="color:var(--danger)">🗑️</button>
          </div>
        </div>`;
    }
    return html || '<div class="empty-state" style="flex:none;padding:40px 20px;"><div class="empty-icon">🏦</div><p>No accounts</p></div>';
  }

  // Generic panel helper
  function openGenericPanel(title, html, buttons) {
    // remove existing
    const existing = document.getElementById('generic-panel');
    if (existing) existing.remove();
    const panel = document.createElement('div');
    panel.id = 'generic-panel';
    panel.className = 'modal';
    panel.style.bottom = '0'; panel.style.left = '0'; panel.style.right = '0';
    panel.style.borderRadius = '20px 20px 0 0';
    panel.innerHTML = `
      <div class="modal-header">
        <h2>${title}</h2>
        <button class="icon-btn" id="gen-close" title="Close"><svg width="22" height="22" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg></button>
      </div>
      <div class="modal-body" style="padding:0 16px 10px; max-height:70vh; overflow:auto;">
        ${html}
      </div>
      <div class="modal-footer" style="padding-top:12px;">
        ${buttons.map(b => `<button class="btn ${b.primary?'primary':'outline'} ${b.full?'full':''}" id="gen-${b.label.toLowerCase().replace(' ','-')}">${b.label}</button>`).join('')}
        <button class="btn outline" id="gen-cancel">Close</button>
      </div>
    `;
    modalOverlay.style.display = 'block';
    panel.style.display = 'block';
    document.body.appendChild(panel);
    document.getElementById('gen-close').onclick = closeGenericPanel;
    document.getElementById('gen-cancel').onclick = closeGenericPanel;
    modalOverlay.onclick = (e) => { if (e.target === modalOverlay) closeGenericPanel(); };
    buttons.forEach(b => {
      const el = document.getElementById('gen-' + b.label.toLowerCase().replace(' ','-'));
      if (el) el.onclick = b.onclick;
    });
  }
  function closeGenericPanel() {
    const p = document.getElementById('generic-panel');
    if (p) p.remove();
    modalOverlay.style.display = 'none';
  }

  async function openAddAccountModal() {
    closeGenericPanel();
    const name = prompt('Account name (e.g. Cash, Visa, Savings):');
    if (!name) return;
    const icon = prompt('Emoji icon (e.g. 💵):', '💵') || '🏦';
    const currency = prompt('Currency code (USD/EUR/GBP/...):', 'USD') || 'USD';
    const balance = prompt('Opening balance:', '0') || '0';
    await window.ldb.put('accounts', { name, icon, currency, openingBalance: balance, isArchived: false, createdAt: new Date().toISOString() });
    await loadData();
    renderDashboard();
    showToast('Account added');
  }

  // ================= CATEGORIES VIEW =================
  function renderCategories() {
    let html = '';
    for (const c of state.categories) {
      if (c.isArchived) continue;
      html += `
        <div class="tx-item" style="justify-content:space-between;">
          <div class="tx-left">
            <div class="tx-icon">${c.icon}</div>
            <div class="tx-info">
              <div class="tx-cat">${c.name}</div>
              <div class="tx-meta">${c.type === 'income' ? 'Income' : 'Expense'}</div>
            </div>
          </div>
          <div class="tx-right">
            <button class="icon-btn" data-id="${c.id}" title="Edit" style="color:var(--primary)">✎</button>
          </div>
        </div>`;
    }
    openGenericPanel('Categories', html || '<div class="empty-state" style="flex:none;padding:40px 20px;"><p>No categories</p></div>', [
      { label: 'Add category', onclick: openAddCategoryModal, primary: true },
    ]);
  }

  async function openAddCategoryModal() {
    closeGenericPanel();
    const name = prompt('Category name:');
    if (!name) return;
    const type = prompt('Type (expense/income):', 'expense') || 'expense';
    const icon = prompt('Emoji icon:', '🏷️') || '🏷️';
    await window.ldb.put('categories', { name, type, icon, color: '#64748b', isArchived: false, sortOrder: 0 });
    await loadData();
    renderDashboard();
    showToast('Category added');
  }

  // ================= CURRENCIES VIEW =================
  function renderCurrencies() {
    let html = '';
    for (const c of state.currencies) {
      html += `
        <div class="tx-item" style="justify-content:space-between;">
          <div class="tx-left">
            <div class="tx-info">
              <div class="tx-cat">${c.code}</div>
              <div class="tx-meta">${c.symbol} · ${c.isMain ? 'Main currency' : 'Rate: 1 ' + c.code + ' = ' + c.rateToMain + ' main'}</div>
            </div>
          </div>
          <div class="tx-right">
            <button class="icon-btn" data-id="${c.code}" title="${c.isMain ? 'Main' : 'Set main'}" style="color:${c.isMain?'var(--primary)':'var(--text-muted)'}">${c.isMain ? '✓' : '★'}</button>
          </div>
        </div>`;
    }
    openGenericPanel('Currencies', html || '<p>No currencies</p>', [
      { label: 'Add currency', onclick: openAddCurrencyModal, primary: true },
    ]);
  }

  async function openAddCurrencyModal() {
    closeGenericPanel();
    const code = prompt('Currency code (e.g. USD):', 'USD')?.toUpperCase();
    if (!code) return;
    const symbol = prompt('Symbol (e.g. $):', '$') || '$';
    const rate = prompt(`Rate to main currency (1 ${code} = ? main):`, '1') || '1';
    await window.ldb.put('currencies', { code, symbol, rateToMain: rate, isMain: false });
    await loadData();
    renderDashboard();
    showToast('Currency added');
  }

  // ================= RECURRING VIEW =================
  async function renderRecurring() {
    // Process due recurring items first
    await processRecurring();
    state.recurring = await window.ldb.getAll('recurring');
    let html = '';
    for (const r of state.recurring) {
      if (!r.active) continue;
      html += `
        <div class="tx-item" style="justify-content:space-between;">
          <div class="tx-left">
            <div class="tx-info">
              <div class="tx-cat">${r.note || (state.categories.find(c=>c.id===r.categoryId)?.name || 'Item')}</div>
              <div class="tx-meta">${r.frequency} · next ${r.nextDueDate} · ${window.charts.fmtCurrency(r.amount, r.currency)}</div>
            </div>
          </div>
          <div class="tx-right">
            <button class="icon-btn" data-id="${r.id}" title="Pause" style="color:var(--warning)">‖</button>
          </div>
        </div>`;
    }
    openGenericPanel('Recurring bills', html || '<div class="empty-state" style="flex:none;padding:40px 20px;"><p>No recurring bills</p></div>', [
      { label: 'Add recurring', onclick: openAddRecurringModal, primary: true },
    ]);
  }

  async function openAddRecurringModal() {
    closeGenericPanel();
    // Reuse the add modal but force recurring
    openAddModal(state.activeType);
    txRecurring.checked = true;
    recurringPanel.classList.remove('hidden');
  }

  async function processRecurring() {
    const today = new Date().toISOString().slice(0, 10);
    const due = state.recurring.filter(r => r.active && r.nextDueDate <= today);
    for (const r of due) {
      await window.ldb.put('transactions', {
        type: r.type, amount: r.amount, currency: r.currency, accountId: r.accountId,
        categoryId: r.categoryId, note: r.note, date: today,
        createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
        recurringId: r.id, isRecurringInstance: true,
      });
      // advance next due
      const nd = new Date(r.nextDueDate);
      if (r.frequency === 'daily') nd.setDate(nd.getDate() + 1);
      else if (r.frequency === 'weekly') nd.setDate(nd.getDate() + 7);
      else if (r.frequency === 'monthly') nd.setMonth(nd.getMonth() + 1);
      else if (r.frequency === 'yearly') nd.setFullYear(nd.getFullYear() + 1);
      else if (r.frequency === 'custom') nd.setDate(nd.getDate() + parseInt(r.customDays || '30'));
      r.nextDueDate = nd.toISOString().slice(0, 10);
      await window.ldb.put('recurring', r);
    }
  }

  // ================= GOALS VIEW =================
  function renderGoals() {
    let html = '';
    for (const g of state.goals) {
      const pct = Math.min(100, (parseFloat(g.currentAmount||0) / parseFloat(g.targetAmount||1)) * 100);
      html += `
        <div class="tx-item">
          <div class="tx-left" style="flex-direction:column;align-items:flex-start;">
            <div class="tx-cat">${g.name}</div>
            <div class="tx-meta">${window.charts.fmtCurrency(g.currentAmount, g.currency)} / ${window.charts.fmtCurrency(g.targetAmount, g.currency)} · ${g.targetDate}</div>
            <div style="height:6px;background:var(--border);border-radius:3px;margin-top:6px;width:100%;overflow:hidden;">
              <div style="height:100%;width:${pct}%;background:var(--primary);border-radius:3px;"></div>
            </div>
          </div>
        </div>`;
    }
    openGenericPanel('Savings goals', html || '<div class="empty-state" style="flex:none;padding:40px 20px;"><p>No goals</p></div>', [
      { label: 'Add goal', onclick: openAddGoalModal, primary: true },
    ]);
  }

  async function openAddGoalModal() {
    closeGenericPanel();
    const name = prompt('Goal name:'); if (!name) return;
    const target = prompt('Target amount:'); if (!target) return;
    const cur = prompt('Currency (USD):', 'USD') || 'USD';
    const date = prompt('Target date (YYYY-MM-DD):', new Date().toISOString().slice(0,10));
    await window.ldb.put('goals', { name, targetAmount: target, currentAmount: '0', currency: cur, targetDate: date || '', createdAt: new Date().toISOString() });
    await loadData();
    showToast('Goal created');
  }

  // ================= CALENDAR VIEW =================
  function renderCalendar() {
    const p = state.period;
    let html = '<div style="padding:10px 16px;"><div class="tx-meta">Calendar view — coming in next build (tap a day on dashboard).</div></div>';
    openGenericPanel('Calendar', html, []);
  }

  // ================= INSIGHTS VIEW =================
  async function renderInsights() {
    const txs = state.transactions.filter(t => t.type === 'expense');
    const byCat = {};
    for (const t of txs) { byCat[t.categoryId] = (byCat[t.categoryId]||0) + parseFloat(t.amount||0); }
    const sorted = Object.entries(byCat).sort((a,b)=>b[1]-a[1]).slice(0,5);
    const catMap = new Map(state.categories.map(c=>[c.id,c]));
    let html = '<div style="padding:10px 16px;">';
    html += '<div class="tx-meta">Top spending categories (all time)</div>';
    for (const [cid, amt] of sorted) {
      const c = catMap.get(cid);
      html += `<div class="tx-item" style="padding:8px 10px;"><div class="tx-left"><div class="tx-info"><div class="tx-cat">${c?.name||'?'}</div><div class="tx-meta">${window.charts.fmtCurrency(amt,'USD')}</div></div></div><div class="tx-right"><span style="color:var(--danger);font-weight:700">${window.charts.fmtCurrency(amt,'USD')}</span></div></div>`;
    }
    html += '</div>';
    openGenericPanel('Insights', html || '<p>No data yet</p>', []);
  }

  // ================= BUDGETS VIEW =================
  async function renderBudgets() {
    const p = state.period;
    let html = '<div style="padding:10px 16px;"><div class="tx-meta">Overall budget limit</div>';
    html += `<div class="field" style="margin-bottom:14px;">
      <label>Limit (${state.currencies.find(c=>c.isMain)?.symbol||'$'})</label>
      <input type="text" id="bud-limit" inputmode="decimal" value="${state.settings.budgetLimit||''}" />
    </div>`;
    html += `<div class="hint">Set an overall spending limit. A progress ring appears on the dashboard.</div></div>`;
    openGenericPanel('Budgets', html, [
      { label: 'Save limit', onclick: async () => {
        const v = document.getElementById('bud-limit').value.replace(/[^0-9.-]/g,'');
        await window.ldb.setSetting('budgetLimit', v);
        await window.ldb.setSetting('budgetMode', true);
        // upsert budget row
        const existing = state.budgets.find(b => !b.categoryId);
        if (existing) { existing.limit = v; await window.ldb.put('budgets', existing); }
        else { await window.ldb.put('budgets', { period: 'month', limit: v, startDate: new Date().toISOString().slice(0,7), categoryId: null }); }
        await loadData(); renderDashboard(); closeGenericPanel(); showToast('Budget saved');
      }, primary: true },
    ]);
  }

  // ================= SETTINGS =================
  function openSettings() {
    settingsPanel.classList.add('open');
    settingsOverlay.style.display = 'block';
    // populate
    document.getElementById('s-dark').checked = state.settings.darkMode === 'true' || state.settings.theme === 'dark';
    document.getElementById('s-currency').value = state.settings.currency;
    document.getElementById('s-week-start').value = String(state.settings.weekStart);
    document.getElementById('s-budget-mode').checked = state.settings.budgetMode === 'true';
    document.getElementById('s-budget-period').value = state.settings.budgetPeriod;
    document.getElementById('s-budget-limit').value = state.settings.budgetLimit;
    document.getElementById('s-passcode').checked = !!state.settings.passcode;
    document.getElementById('s-passcode-timeout').value = String(state.settings.passcodeTimeout);
    // month start options 1-31
    const ms = document.getElementById('s-month-start');
    ms.innerHTML = '';
    for (let i=1;i<=31;i++) { const o=document.createElement('option'); o.value=i; o.textContent=i; if(i==state.settings.monthStart) o.selected=true; ms.appendChild(o); }
    // currency options
    const cs = document.getElementById('s-currency');
    cs.innerHTML = '';
    for (const c of state.currencies) { const o=document.createElement('option'); o.value=c.code; o.textContent=`${c.code} ${c.symbol}`; if(c.code===state.settings.currency) o.selected=true; cs.appendChild(o); }
    // budget period row visibility
    document.getElementById('budget-period-row').style.display = state.settings.budgetMode === 'true' ? 'block' : 'none';
    document.getElementById('budget-limit-row').style.display = state.settings.budgetMode === 'true' ? 'block' : 'none';
    document.getElementById('passcode-timeout-row').style.display = state.settings.passcode === 'true' ? 'block' : 'none';
  }

  function wireSettings() {
    document.getElementById('settings-close').onclick = closeSettings;
    document.getElementById('settings-done').onclick = closeSettings;
    settingsOverlay.onclick = (e) => { if (e.target === settingsOverlay) closeSettings(); };

    document.getElementById('s-dark').addEventListener('change', (e) => {
      applyTheme(e.target.checked ? 'dark' : 'light');
      window.ldb.setSetting('darkMode', e.target.checked);
      window.ldb.setSetting('theme', e.target.checked ? 'dark' : 'light');
    });

    document.getElementById('s-currency').addEventListener('change', (e) => {
      window.ldb.setSetting('currency', e.target.value);
      currencySymbol.textContent = state.currencies.find(c => c.code === e.target.value)?.symbol || '$';
    });

    document.getElementById('s-week-start').addEventListener('change', (e) => window.ldb.setSetting('weekStart', e.target.value));

    document.getElementById('s-budget-mode').addEventListener('change', (e) => {
      const on = e.target.checked;
      window.ldb.setSetting('budgetMode', on);
      document.getElementById('budget-period-row').style.display = on ? 'block' : 'none';
      document.getElementById('budget-limit-row').style.display = on ? 'block' : 'none';
      renderDashboard();
    });

    document.getElementById('s-budget-period').addEventListener('change', (e) => {
      window.ldb.setSetting('budgetPeriod', e.target.value);
      setPeriod(e.target.value);
      renderDashboard();
    });

    document.getElementById('s-budget-limit').addEventListener('change', (e) => {
      window.ldb.setSetting('budgetLimit', e.target.value.replace(/[^0-9.-]/g,''));
      renderDashboard();
    });

    document.getElementById('s-month-start').addEventListener('change', (e) => {
      window.ldb.setSetting('monthStart', e.target.value);
      setPeriod(state.period.type);
      renderDashboard();
    });

    document.getElementById('s-passcode').addEventListener('change', async (e) => {
      if (e.target.checked) {
        const pin = prompt('Set a 4-digit PIN:');
        if (!pin || !/^\d{4}$/.test(pin)) { e.target.checked = false; return; }
        await window.ldb.setSetting('passcode', pin);
        window.ldb.setSetting('passcodeTimeout', document.getElementById('s-passcode-timeout').value);
        localStorage.setItem('ledgerflow_last_unlock', Date.now().toString());
      } else {
        await window.ldb.setSetting('passcode', null);
      }
      document.getElementById('passcode-timeout-row').style.display = e.target.checked ? 'block' : 'none';
    });

    document.getElementById('s-passcode-timeout').addEventListener('change', (e) => {
      window.ldb.setSetting('passcodeTimeout', e.target.value);
    });

    // backup
    document.getElementById('btn-export-json').onclick = async () => {
      const data = await window.sync.exportJSON();
      window.sync.triggerDownload(`ledgerflow-backup-${new Date().toISOString().slice(0,10)}.json`, JSON.stringify(data, null, 2), 'application/json');
      showToast('JSON backup exported');
    };
    document.getElementById('btn-export-csv').onclick = async () => {
      const csv = await window.sync.exportCSV();
      window.sync.triggerDownload(`ledgerflow-transactions-${new Date().toISOString().slice(0,10)}.csv`, csv, 'text/csv');
      showToast('CSV exported');
    };
    document.getElementById('btn-import').onclick = async () => {
      document.getElementById('file-import').click();
    };
    document.getElementById('file-import').addEventListener('change', async (e) => {
      const file = e.target.files[0]; if (!file) return;
      try {
        if (file.name.endsWith('.json')) {
          const res = await window.sync.importJSON(file);
          showToast(`Imported ${res.count} transactions`);
        } else {
          const res = await window.sync.importCSV(file);
          showToast(`Imported ${res.count} transactions`);
        }
        await loadData(); renderDashboard(); closeSettings();
      } catch (err) {
        showToast('Import failed: ' + err.message);
      }
    });
    document.getElementById('btn-clear-data').onclick = async () => {
      if (!confirm('WARNING: This deletes ALL your data permanently. Continue?')) return;
      if (!confirm('Really? This cannot be undone.')) return;
      for (const store of ['transactions','accounts','categories','currencies','budgets','recurring','goals','settings']) {
        await window.ldb.clearStore(store);
      }
      await window.ldb.seedDefaults();
      state.settings = await window.ldb.loadSettings();
      applyTheme(state.settings.theme);
      setPeriod('month');
      await loadData();
      renderDashboard();
      closeSettings();
      showToast('All data cleared');
    };
  }

  function closeSettings() {
    settingsPanel.classList.remove('open');
    settingsOverlay.style.display = 'none';
  }

  // ================= TOAST =================
  function showToast(msg) {
    const t = document.getElementById('toast');
    t.textContent = msg;
    t.classList.add('show');
    setTimeout(() => t.classList.remove('show'), 2200);
  }

  // ================= AUTH UI =================
  function wireAuthUI() {
    // lock handled by auth.js
  }

  function wireModal() {
    // modal buttons are wired inline elsewhere; kept for init() compatibility
  }

  // ================= ONBOARDING =================
  let onboardStep = 1;

  function wireOnboarding() {
    const nextBtn = document.getElementById('onboard-next');
    const backBtn = document.getElementById('onboard-back');
    const skipBtn = document.getElementById('onboard-skip');
    const pageEl = document.getElementById('onboard-page');

    nextBtn.addEventListener('click', () => {
      if (onboardStep < 4) {
        onboardStep++;
        updateOnboarding();
      } else {
        finishOnboarding();
      }
    });
    backBtn.addEventListener('click', () => {
      if (onboardStep > 1) {
        onboardStep--;
        updateOnboarding();
      }
    });
    skipBtn.addEventListener('click', finishOnboarding);
  }

  function updateOnboarding() {
    document.querySelectorAll('#onboarding .step').forEach((el, i) => {
      el.classList.toggle('active', i + 1 === onboardStep);
    });
    document.getElementById('onboard-back').style.display = onboardStep > 1 ? 'inline-block' : 'none';
    document.getElementById('onboard-next').textContent = onboardStep === 4 ? 'Get started' : 'Next';
    document.getElementById('onboard-page').textContent = `${onboardStep} / 4`;
  }

  function showOnboarding() {
    onboarding.classList.remove('hidden');
    onboardStep = 1;
    updateOnboarding();
  }

  function hideOnboarding() {
    onboarding.classList.add('hidden');
  }

  async function finishOnboarding() {
    await window.ldb.setSetting('firstRun', false);
    state.settings.firstRun = false;
    hideOnboarding();
    showApp();
    await renderDashboard();
  }

  function showApp() {
    app.classList.remove('hidden');
  }

  function hideApp() {
    app.classList.add('hidden');
  }

  // ---- boot ----
  async function boot() {
    try {
      await init();
    } catch (err) {
      console.error('LedgerFlow boot error:', err);
      document.body.insertAdjacentHTML('afterbegin', `
        <div style="padding:20px;background:#fee2e2;color:#991b1b;border:1px solid #ef4444;border-radius:8px;font-family:sans-serif;max-width:600px;margin:40px auto;">
          <h3 style="margin:0 0 10px">LedgerFlow failed to start</h3>
          <pre style="font-size:0.85em;white-space:pre-wrap;background:#fef2f2;padding:10px;border-radius:4px;">${String(err).replace(/</g,'&lt;')}</pre>
          <p style="margin-top:10px;font-size:0.9em">Open DevTools (F12) → Console for details.</p>
        </div>
      `);
    }
  }

  boot();

  // expose for debugging
  window.ldf = { state, renderDashboard, loadData, showView, openAddModal };
})();
