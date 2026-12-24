// ============================ LedgerFlow — Application ============================
(function() {
  'use strict';

  // ---------- Safe element getter ----------
  function $(id) { return document.getElementById(id); }

  // ---------- DOM refs (lazy, checked on use) ----------
  const moneyIncome = $('money-income');
  const moneyExpense = $('money-expense');
  const moneyBalance = $('money-balance');
  const periodChip = $('period-chip');
  const centerTotal = $('center-total');
  const centerLabel = $('center-label');
  const budgetRingWrap = $('budget-ring-wrap');
  const budgetRingValue = $('budget-ring-value');
  const budgetRingFill = $('budget-ring-fill');
  const budgetRingCap = $('budget-ring-cap');
  const listSection = $('list-section');
  const txList = $('tx-list');
  const emptyState = $('empty-state');
  const listFooter = $('list-footer');
  const fabLayer = $('fab-layer');
  const fabBg = $('fab-bg');
  const fabExpense = $('fab-expense');
  const fabIncome = $('fab-income');
  const fabTransfer = $('fab-transfer');
  const fabClose = $('fab-close');
  const btnQuickAdd = $('btn-quick-add');
  const btnMenu = $('btn-menu');
  const btnPeriod = $('btn-period');
  const btnListToggle = $('btn-list-toggle');
  const btnFilter = $('btn-filter');
  const modalOverlay = $('modal-overlay');
  const addModal = $('add-modal');
  const modalClose = $('modal-close');
  const modalTitle = $('modal-title');
  const txAmount = $('tx-amount');
  const txDate = $('tx-date');
  const txNote = $('tx-note');
  const noteChips = $('note-chips');
  const accountPill = $('account-pill');
  const categoryGrid = $('category-grid');
  const typeExpenseBtn = $('type-expense');
  const typeIncomeBtn = $('type-income');
  const typeTransferBtn = $('type-transfer');
  const calcKeypad = $('calc-keypad');
  const currencySym = $('currency-sym');
  const txEditingId = $('tx-editing-id');
  const modalSave = $('modal-save');
  const modalCancel = $('modal-cancel');
  const modalDelete = $('modal-delete');
  const txRecurring = $('tx-recurring');
  const recurringPanel = $('recurring-panel');
  const txFrequency = $('tx-frequency');
  const txRecurStart = $('tx-recur-start');
  const txRecurEnd = $('tx-recur-end');
  const txRecurCustom = $('tx-recur-custom');
  const menuBackdrop = $('menu-backdrop');
  const sideMenu = $('side-menu');
  const menuClose = $('menu-close');
  const settingsOverlay = $('settings-overlay');
  const settingsPanel = $('settings-panel');
  const settingsClose = $('settings-close');
  const settingsDone = $('settings-done');
  const sDark = $('s-dark');
  const sCurrency = $('s-currency');
  const sWeekStart = $('s-week-start');
  const sMonthStart = $('s-month-start');
  const sBudgetMode = $('s-budget-mode');
  const sBudgetPeriod = $('s-budget-period');
  const sBudgetLimit = $('s-budget-limit');
  const budgetPeriodRow = $('budget-period-row');
  const budgetLimitRow = $('budget-limit-row');
  const sPasscode = $('s-passcode');
  const passcodeTimeoutRow = $('passcode-timeout-row');
  const sPasscodeTimeout = $('s-passcode-timeout');
  const btnExportJson = $('btn-export-json');
  const btnExportCsv = $('btn-export-csv');
  const btnImport = $('btn-import');
  const btnClearData = $('btn-clear-data');
  const fileImport = $('file-import');
  const onboardBack = $('onboard-back');
  const onboardNext = $('onboard-next');
  const onboardSkip = $('onboard-skip');
  const onboardPage = $('onboard-page');
  const toastEl = $('toast');
  const screenLock = $('screen-lock');
  const screenOnboard = $('screen-onboard');
  const screenApp = $('screen-app');

  // ---------- State ----------
  let state = {
    settings: {},
    transactions: [],
    accounts: [],
    categories: [],
    currencies: [],
    budgets: [],
    recurring: [],
    goals: [],
    view: 'dashboard',
    period: { type: 'month', start: null, end: null, label: 'This month' },
    selectedAccountId: null,
    selectedCategoryId: null,
    editingTxId: null,
    activeType: 'expense',
    donutChart: null,
  };

  // ---------- Helpers ----------
  function fmtCurrency(amount, currency) {
    const sym = { USD: '$', EUR: '€', GBP: '£', JPY: '¥', CAD: 'C$', AUD: 'A$', INR: '₹' }[currency] || currency;
    const n = Math.abs(parseFloat(amount || 0));
    const noDecimal = ['JPY', 'KRW', 'VND', 'IDR'].includes(currency);
    return sym + n.toLocaleString(undefined, { minimumFractionDigits: noDecimal ? 0 : 2, maximumFractionDigits: noDecimal ? 0 : 2 });
  }

  function showToast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    setTimeout(() => toastEl.classList.remove('show'), 2200);
  }

  function applyTheme(theme) {
    if (!document.documentElement) return;
    if (theme === 'system') theme = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', theme);
  }

  // ---------- Period ----------
  function setPeriod(type, customStart, customEnd) {
    const now = new Date();
    const weekStart = parseInt(state.settings.weekStart || '1', 10);
    const monthStart = parseInt(state.settings.monthStart || '1', 10);
    let start, end, label;

    if (type === 'month') {
      start = new Date(now.getFullYear(), now.getMonth(), monthStart || 1);
      end = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);
      label = start.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
    } else if (type === 'week') {
      const day = now.getDay();
      const offset = (day - weekStart + 7) % 7;
      start = new Date(now); start.setDate(now.getDate() - offset); start.setHours(0,0,0,0);
      end = new Date(start); end.setDate(start.getDate() + 6); end.setHours(23,59,59,999);
      label = 'Week of ' + start.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
    } else {
      start = new Date(customStart); end = new Date(customEnd); end.setHours(23,59,59,999);
      label = 'Custom range';
    }
    state.period = { type, start, end, label };
    if (periodChip) periodChip.textContent = label;
  }

  // ---------- Data load ----------
  async function loadData() {
    state.transactions = await window.ldb.getAll('transactions');
    state.accounts = await window.ldb.getAll('accounts');
    state.categories = await window.ldb.getAll('categories');
    state.currencies = await window.ldb.getAll('currencies');
    state.budgets = await window.ldb.getAll('budgets');
    state.recurring = await window.ldb.getAll('recurring');
    state.goals = await window.ldb.getAll('goals');

    if (!state.selectedAccountId && state.accounts.length) state.selectedAccountId = state.accounts[0].id;

    if (sCurrency) {
      sCurrency.innerHTML = '';
      for (const c of state.currencies) {
        const o = document.createElement('option'); o.value = c.code; o.textContent = c.code + ' ' + c.symbol;
        if (c.code === state.settings.currency) o.selected = true;
        sCurrency.appendChild(o);
      }
    }
    if (currencySym) {
      const c = state.currencies.find(x => x.code === state.settings.currency) || state.currencies[0];
      currencySym.textContent = c ? c.symbol : '$';
    }

    if (sMonthStart) {
      sMonthStart.innerHTML = '';
      for (let i = 1; i <= 31; i++) {
        const o = document.createElement('option'); o.value = i; o.textContent = i;
        if (i == state.settings.monthStart) o.selected = true;
        sMonthStart.appendChild(o);
      }
    }
  }

  // ---------- Render dashboard ----------
  async function renderDashboard() {
    const p = state.period;
    const inPeriod = state.transactions.filter(t => {
      const d = new Date(t.date); return d >= p.start && d <= p.end;
    });

    let totalIncome = 0, totalExpense = 0;
    const expenseByCat = {};
    const accountBalances = {};
    for (const acc of state.accounts) accountBalances[acc.id] = parseFloat(acc.openingBalance || 0);

    for (const t of inPeriod) {
      const amt = parseFloat(t.amount || 0);
      if (t.type === 'income') {
        totalIncome += amt; accountBalances[t.accountId] = (accountBalances[t.accountId] || 0) + amt;
      } else if (t.type === 'expense') {
        totalExpense += amt; expenseByCat[t.categoryId] = (expenseByCat[t.categoryId] || 0) + amt;
        accountBalances[t.accountId] = (accountBalances[t.accountId] || 0) - amt;
      } else if (t.type === 'transfer') {
        accountBalances[t.accountId] = (accountBalances[t.accountId] || 0) - amt;
        if (t.toAccountId) accountBalances[t.toAccountId] = (accountBalances[t.toAccountId] || 0) + amt;
      }
    }

    if (moneyIncome) moneyIncome.textContent = '+' + fmtCurrency(totalIncome, 'USD');
    if (moneyExpense) moneyExpense.textContent = '–' + fmtCurrency(totalExpense, 'USD');
    if (moneyBalance) moneyBalance.textContent = fmtCurrency(totalIncome - totalExpense, 'USD');

    // Donut chart
    const catMap = new Map(state.categories.map(c => [c.id, c]));
    const data = [], labels = [], colors = [], others = [];
    const entries = Object.entries(expenseByCat).sort((a, b) => b[1] - a[1]);
    for (let i = 0; i < entries.length; i++) {
      const [catId, val] = entries[i];
      const cat = catMap.get(catId);
      if (i < 7) { data.push(val); labels.push(cat ? cat.name : 'Unknown'); colors.push(cat ? cat.color : '#94a3b8'); }
      else others.push(val);
    }
    if (others.reduce((a,b) => a+b, 0) > 0) { data.push(others.reduce((a,b)=>a+b,0)); labels.push('Other'); colors.push('#94a3b8'); }

    const ctx = $('donutChart') ? $('donutChart').getContext('2d') : null;
    if (state.donutChart) state.donutChart.destroy();
    if (ctx && typeof Chart !== 'undefined') {
      state.donutChart = new Chart(ctx, {
        type: 'doughnut',
        data: { labels, datasets: [{ data, backgroundColor: colors, borderWidth: 0, hoverOffset: 24 }] },
        options: { responsive: true, maintainAspectRatio: false, cutout: '78%', plugins: { legend: { display: false }, tooltip: { backgroundColor: 'rgba(15,23,42,0.85)', titleColor: '#fff', bodyColor: '#fff', titleFont: { weight: '700' }, padding: 10, cornerRadius: 8, callbacks: { label: (ctxItem) => { const pct = totalExpense > 0 ? ((ctxItem.parsed / totalExpense) * 100).toFixed(1) : 0; return ctxItem.label + ': ' + fmtCurrency(ctxItem.parsed, 'USD') + ' (' + pct + '%)'; } } } }, animation: { animateScale: true, animateRotate: true } }
      });
    }
    if (centerTotal) centerTotal.textContent = fmtCurrency(totalExpense, 'USD');
    if (centerLabel) centerLabel.textContent = 'spent';

    // Budget ring
    const budget = state.budgets.find(b => b.period === p.type && !b.categoryId);
    const limit = budget ? parseFloat(budget.limit) : parseFloat(state.settings.budgetLimit || 0);
    if (budgetRingWrap) {
      if (limit && limit > 0) {
        budgetRingWrap.style.display = 'flex';
        const pct = Math.min(100, (totalExpense / limit) * 100);
        const deg = (pct / 100) * 360;
        budgetRingFill.style.transform = `rotate(-90deg)`;
        budgetRingFill.style.clipPath = `polygon(50% 50%, 50% 0%, ${50 + 50*Math.sin(2*Math.PI*pct/100)}% ${50 - 50*Math.cos(2*Math.PI*pct/100)}%, 50% 100%)`;
        if (budgetRingValue) budgetRingValue.textContent = Math.max(0, 100 - pct).toFixed(0) + '%';
        const remaining = limit - totalExpense;
        if (budgetRingCap) {
          budgetRingCap.textContent = fmtCurrency(remaining, 'USD') + ' / ' + fmtCurrency(limit, 'USD');
          budgetRingCap.style.color = remaining < 0 ? 'var(--danger)' : 'var(--text-muted)';
        }
      } else {
        budgetRingWrap.style.display = 'none';
      }
    }

    // Transaction list
    renderTxList();
  }

  function renderTxList() {
    if (!txList) return;
    txList.innerHTML = '';
    const shown = state.transactions.slice().sort((a, b) => new Date(b.date) - new Date(a.date)).slice(0, 50);
    if (shown.length === 0) {
      if (emptyState) emptyState.style.display = 'flex';
      if (listFooter) listFooter.textContent = '';
    } else {
      if (emptyState) emptyState.style.display = 'none';
      for (const t of shown) txList.appendChild(createTxItem(t));
      const inc = state.transactions.filter(t => t.type === 'income').reduce((s, t) => s + parseFloat(t.amount || 0), 0);
      const exp = state.transactions.filter(t => t.type === 'expense').reduce((s, t) => s + parseFloat(t.amount || 0), 0);
      if (listFooter) listFooter.textContent = 'Income ' + fmtCurrency(inc, 'USD') + '  •  Expense ' + fmtCurrency(exp, 'USD') + '  •  Net ' + fmtCurrency(inc - exp, 'USD');
    }
  }

  function createTxItem(t) {
    const div = document.createElement('div');
    div.className = 'tx-item';
    const cat = state.categories.find(c => c.id === t.categoryId);
    const sign = t.type === 'expense' ? '–' : (t.type === 'income' ? '+' : '↔');
    const color = t.type === 'expense' ? 'var(--danger)' : (t.type === 'income' ? 'var(--primary)' : 'var(--accent)');
    const accName = (state.accounts.find(a => a.id === t.accountId) || {}).name || '';

    div.innerHTML = `
      <div class="tx-left">
        <div class="tx-icon" style="color:${cat?.color || 'var(--text-muted)'}">${cat?.icon || '🏷️'}</div>
        <div class="tx-info">
          <div class="tx-cat">${cat?.name || 'Uncategorized'}</div>
          <div class="tx-meta">${accName} ${t.note ? '· ' + t.note : ''} ${new Date(t.date).toLocaleDateString()}</div>
        </div>
      </div>
      <div class="tx-right">
        <span class="tx-amount ${t.type}" style="color:${color}">${sign} ${fmtCurrency(t.amount, t.currency || 'USD')}</span>
        <button class="icon-btn tx-edit" data-id="${t.id}" title="Edit">
          <svg width="16" height="16" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2"><path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
        </button>
        <button class="icon-btn tx-del" data-id="${t.id}" title="Delete" style="color:var(--danger)">
          <svg width="16" height="16" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2"/></svg>
        </button>
      </div>`;
    div.querySelector('.tx-edit').onclick = (e) => { e.stopPropagation(); openEditModal(t); };
    div.querySelector('.tx-del').onclick = (e) => { e.stopPropagation(); deleteTx(t.id); };
    return div;
  }

  async function deleteTx(id) {
    if (!confirm('Delete this transaction?')) return;
    await window.ldb.del('transactions', id);
    await loadData();
    renderDashboard();
    showToast('Deleted');
  }

  // ---------- Modal: add/edit ----------
  function openAddModal(type = 'expense') {
    state.activeType = type;
    state.editingTxId = null;
    if (txEditingId) txEditingId.value = '';
    if (modalDelete) modalDelete.style.display = 'none';
    if (modalTitle) modalTitle.textContent = type === 'expense' ? 'New expense' : (type === 'income' ? 'New income' : 'New transfer');

    [typeExpenseBtn, typeIncomeBtn, typeTransferBtn].forEach(b => { if (b) b.classList.remove('active'); });
    const map = { expense: typeExpenseBtn, income: typeIncomeBtn, transfer: typeTransferBtn };
    if (map[type]) map[type].classList.add('active');

    if (txAmount) { txAmount.value = ''; txAmount.focus(); }
    if (txNote) txNote.value = '';
    if (txRecurring) { txRecurring.checked = false; }
    if (recurringPanel) recurringPanel.classList.add('hidden');
    if (txDate) txDate.value = new Date().toISOString().slice(0, 10);

    const defAcc = state.accounts.find(a => a.id === state.selectedAccountId) || state.accounts[0];
    selectAccount(defAcc.id);
    buildCategoryGrid();
    const cats = state.categories.filter(c => c.type === type);
    selectCategory(cats[0] ? cats[0].id : null);

    const acc = state.accounts.find(a => a.id === defAcc.id);
    const cur = state.currencies.find(c => c.code === (acc ? acc.currency : 'USD'));
    if (currencySym) currencySym.textContent = cur ? cur.symbol : '$';

    if (modalOverlay) modalOverlay.style.display = 'block';
    if (addModal) addModal.style.display = 'block';
  }

  async function openEditModal(t) {
    state.activeType = t.type;
    state.editingTxId = t.id;
    if (txEditingId) txEditingId.value = t.id;
    if (modalDelete) modalDelete.style.display = 'block';
    if (modalTitle) modalTitle.textContent = 'Edit transaction';

    [typeExpenseBtn, typeIncomeBtn, typeTransferBtn].forEach(b => { if (b) b.classList.remove('active'); });
    const map = { expense: typeExpenseBtn, income: typeIncomeBtn, transfer: typeTransferBtn };
    if (map[t.type]) map[t.type].classList.add('active');

    if (txAmount) txAmount.value = parseFloat(t.amount).toString();
    if (txNote) txNote.value = t.note || '';
    if (txDate) txDate.value = t.date;
    selectAccount(t.accountId);
    selectCategory(t.categoryId);
    if (txRecurring) txRecurring.checked = false;
    if (recurringPanel) recurringPanel.classList.add('hidden');

    const acc = state.accounts.find(a => a.id === t.accountId);
    const cur = state.currencies.find(c => c.code === (acc ? acc.currency : 'USD'));
    if (currencySym) currencySym.textContent = cur ? cur.symbol : '$';

    if (modalOverlay) modalOverlay.style.display = 'block';
    if (addModal) addModal.style.display = 'block';
  }

  function closeModal() {
    if (modalOverlay) { modalOverlay.style.display = 'none'; modalOverlay.removeAttribute('style'); }
    if (addModal) addModal.style.display = 'none';
  }

  function selectAccount(id) {
    state.selectedAccountId = id;
    const acc = state.accounts.find(a => a.id === id);
    if (!acc) return;
    if (accountPill) accountPill.textContent = (acc.icon || '🏦') + ' • ' + acc.name;
    const cur = state.currencies.find(c => c.code === acc.currency);
    if (currencySym) currencySym.textContent = cur ? cur.symbol : '$';
  }

  function selectCategory(id) {
    state.selectedCategoryId = id;
    if (!categoryGrid) return;
    categoryGrid.querySelectorAll('.cat-chip').forEach(c => c.classList.toggle('selected', c.dataset.id === String(id)));
  }

  function buildCategoryGrid() {
    if (!categoryGrid) return;
    categoryGrid.innerHTML = '';
    const cats = state.categories.filter(c => c.type === state.activeType);
    for (const c of cats) {
      const chip = document.createElement('div');
      chip.className = 'cat-chip'; chip.dataset.id = c.id;
      chip.innerHTML = '<div class="emoji">' + c.icon + '</div><div>' + c.name + '</div>';
      chip.onclick = () => selectCategory(c.id);
      categoryGrid.appendChild(chip);
    }
    if (cats.length) selectCategory(cats[0].id);
  }

  if (calcKeypad) {
    calcKeypad.addEventListener('click', (e) => {
      const btn = e.target.closest('.calc-btn');
      if (!btn) return;
      const key = btn.dataset.key;
      const val = txAmount ? txAmount.value : '';
      if (key === 'AC') { if (txAmount) txAmount.value = ''; }
      else if (key === '+/-') { if (txAmount) txAmount.value = val.startsWith('-') ? val.slice(1) : (val ? '-' + val : ''); }
      else if (key === 'del') { if (txAmount) txAmount.value = val.slice(0, -1); }
      else if (key === '.') { if (txAmount && !val.includes('.')) txAmount.value = (val || '0') + '.'; }
      else if (key === '00') { if (txAmount) txAmount.value = val + '00'; }
      else { if (txAmount) txAmount.value = val + key; }
      if (txAmount) txAmount.dispatchEvent(new Event('input'));
    });
  }

  if (txAmount) {
    txAmount.addEventListener('input', (e) => {
      let v = e.target.value.replace(/[^0-9.-]/g, '');
      const parts = v.split('.');
      if (parts.length > 2) v = parts[0] + '.' + parts.slice(1).join('');
      e.target.value = v;
    });
  }

  [typeExpenseBtn, typeIncomeBtn, typeTransferBtn].forEach(btn => {
    if (!btn) return;
    btn.addEventListener('click', () => {
      state.activeType = btn.dataset.type;
      [typeExpenseBtn, typeIncomeBtn, typeTransferBtn].forEach(b => { if (b) b.classList.remove('active'); });
      btn.classList.add('active');
      buildCategoryGrid();
      if (!state.editingTxId && txAmount) txAmount.value = '';
    });
  });

  if (txRecurring) {
    txRecurring.addEventListener('change', () => {
      if (recurringPanel) recurringPanel.classList.toggle('hidden', !txRecurring.checked);
    });
  }

  if (modalSave) {
    modalSave.addEventListener('click', async () => {
      if (!txAmount) return;
      const amount = txAmount.value.replace(/[^0-9.-]/g, '');
      if (!amount || parseFloat(amount) === 0) { showToast('Enter a valid amount'); return; }
      if (!state.selectedCategoryId) { showToast('Pick a category'); return; }

      const curCode = state.currencies.find(c => c.symbol === currencySym.textContent)?.code || 'USD';
      const rec = {
        type: state.activeType, amount, currency: curCode,
        accountId: state.selectedAccountId, categoryId: state.selectedCategoryId,
        note: txNote ? txNote.value.trim() : '', date: txDate ? txDate.value : '',
        createdAt: state.editingTxId ? (state.transactions.find(t => t.id == state.editingTxId)?.createdAt || new Date().toISOString()) : new Date().toISOString(),
        updatedAt: new Date().toISOString(), recurringId: null, isRecurringInstance: false, toAccountId: null,
      };

      if (txRecurring && txRecurring.checked) {
        const freq = txFrequency ? txFrequency.value : 'monthly';
        const nextDue = new Date(txDate ? txDate.value : '');
        if (freq === 'daily') nextDue.setDate(nextDue.getDate() + 1);
        else if (freq === 'weekly') nextDue.setDate(nextDue.getDate() + 7);
        else if (freq === 'monthly') nextDue.setMonth(nextDue.getMonth() + 1);
        else if (freq === 'yearly') nextDue.setFullYear(nextDue.getFullYear() + 1);
        else if (freq === 'custom') nextDue.setDate(nextDue.getDate() + parseInt(txRecurCustom ? txRecurCustom.value : '30'));

        const recTemplate = {
          type: state.activeType, amount, currency: curCode, accountId: state.selectedAccountId,
          categoryId: state.selectedCategoryId, note: txNote ? txNote.value.trim() : '', frequency: freq,
          startDate: txDate ? txDate.value : '', endDate: txRecurEnd ? txRecurEnd.value : null,
          nextDueDate: nextDue.toISOString().slice(0, 10), active: true, createdAt: new Date().toISOString(),
        };
        const recId = await window.ldb.put('recurring', recTemplate);
        rec.recurringId = recId;
      }

      if (state.editingTxId) await window.ldb.put('transactions', { ...rec, id: parseInt(state.editingTxId) });
      else await window.ldb.put('transactions', rec);

      closeModal();
      await loadData();
      renderDashboard();
      showToast('Saved');
    });
  }

  if (modalCancel) modalCancel.addEventListener('click', closeModal);
  if (modalClose) modalClose.addEventListener('click', closeModal);
  if (modalOverlay) modalOverlay.addEventListener('click', (e) => { if (e.target === modalOverlay) closeModal(); });

  if (modalDelete) {
    modalDelete.addEventListener('click', async () => {
      if (!state.editingTxId) return;
      if (confirm('Delete this transaction?')) {
        await window.ldb.del('transactions', parseInt(state.editingTxId));
        closeModal();
        await loadData();
        renderDashboard();
        showToast('Deleted');
      }
    });
  }

  // ---------- FAB ----------
  if (btnQuickAdd) btnQuickAdd.addEventListener('click', () => { fabLayer.style.display = 'flex'; setTimeout(() => { fabBg.style.opacity = 1; }, 10); });
  if (fabBg) fabBg.addEventListener('click', closeFAB);
  if (fabClose) fabClose.addEventListener('click', closeFAB);
  if (fabExpense) fabExpense.addEventListener('click', () => { closeFAB(); openAddModal('expense'); });
  if (fabIncome) fabIncome.addEventListener('click', () => { closeFAB(); openAddModal('income'); });
  if (fabTransfer) fabTransfer.addEventListener('click', () => { closeFAB(); openAddModal('transfer'); });

  function closeFAB() {
    if (fabBg) fabBg.style.opacity = 0;
    setTimeout(() => { if (fabLayer) fabLayer.style.display = 'none'; }, 220);
  }

  // ---------- Menu ----------
  function openMenu() { if (sideMenu) sideMenu.classList.add('open'); if (menuBackdrop) menuBackdrop.style.display = 'block'; }
  function closeMenu() { if (sideMenu) sideMenu.classList.remove('open'); if (menuBackdrop) menuBackdrop.style.display = 'none'; }
  if (btnMenu) btnMenu.addEventListener('click', openMenu);
  if (menuClose) menuClose.addEventListener('click', closeMenu);
  if (menuBackdrop) menuBackdrop.addEventListener('click', closeMenu);

  const menuHandlers = {
    'm-dashboard': () => showView('dashboard'),
    'm-accounts': () => showView('accounts'),
    'm-categories': () => showView('categories'),
    'm-currencies': () => showView('currencies'),
    'm-recurring': () => showView('recurring'),
    'm-goals': () => showView('goals'),
    'm-insights': () => showView('insights'),
    'm-settings': () => openSettings(),
    'm-lock': () => { window.auth.showLockScreen(); closeMenu(); },
  };
  Object.entries(menuHandlers).forEach(([id, fn]) => {
    const el = $(id);
    if (el) el.addEventListener('click', fn);
  });

  async function showView(name) {
    state.view = name;
    closeMenu();
    if (name === 'dashboard') { await renderDashboard(); return; }
    if (name === 'accounts') { renderAccountsPanel(); return; }
    if (name === 'categories') { renderCategoriesPanel(); return; }
    if (name === 'currencies') { renderCurrenciesPanel(); return; }
    if (name === 'recurring') { renderRecurringPanel(); return; }
    if (name === 'goals') { renderGoalsPanel(); return; }
    if (name === 'insights') { renderInsightsPanel(); return; }
  }

  // ---------- Panels ----------
  function openGenericPanel(title, html, buttons) {
    const existing = $('generic-panel');
    if (existing) existing.remove();
    const panel = document.createElement('div');
    panel.id = 'generic-panel';
    panel.className = 'modal';
    panel.style.bottom = '0'; panel.style.left = '0'; panel.style.right = '0';
    panel.style.borderRadius = '22px 22px 0 0';
    panel.innerHTML = `
      <div class="modal-header">
        <h2>${title}</h2>
        <button class="icon-btn" id="gen-close" title="Close"><svg width="22" height="22" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg></button>
      </div>
      <div class="modal-body" style="padding:0 16px 10px; max-height:70vh; overflow:auto;">${html}</div>
      <div class="modal-footer" style="padding-top:12px;">
        ${buttons.map(b => `<button class="btn ${b.primary?'primary':'outline'} ${b.full?'full':''}" id="gen-${String(b.label).toLowerCase().replace(/[^a-z0-9]/g,'-')}">${b.label}</button>`).join('')}
        <button class="btn outline" id="gen-cancel">Close</button>
      </div>`;
    if (modalOverlay) modalOverlay.style.display = 'block';
    panel.style.display = 'block';
    document.body.appendChild(panel);
    const genClose = $('gen-close');
    const genCancel = $('gen-cancel');
    if (genClose) genClose.onclick = closeGenericPanel;
    if (genCancel) genCancel.onclick = closeGenericPanel;
    if (modalOverlay) modalOverlay.onclick = (e) => { if (e.target === modalOverlay) closeGenericPanel(); };
    buttons.forEach(b => { const el = $('gen-' + String(b.label).toLowerCase().replace(/[^a-z0-9]/g,'-')); if (el) el.onclick = b.onclick; });
  }
  function closeGenericPanel() {
    const p = $('generic-panel');
    if (p) p.remove();
    if (modalOverlay) modalOverlay.style.display = 'none';
  }

  async function renderAccountsPanel() {
    let html = '';
    for (const acc of state.accounts) {
      const cur = state.currencies.find(c => c.code === acc.currency);
      html += `<div class="tx-item" style="justify-content:space-between;align-items:center;">
        <div class="tx-left"><div class="tx-icon">${acc.icon}</div><div class="tx-info"><div class="tx-cat">${acc.name}</div><div class="tx-meta">${(cur?.symbol||'') + ' ' + parseFloat(acc.openingBalance||0).toLocaleString()} · ${acc.currency}</div></div></div>
        <div class="tx-right"><button class="icon-btn" data-id="${acc.id}" title="Edit" style="color:var(--primary)">✎</button></div></div>`;
    }
    openGenericPanel('Accounts', html || '<div style="padding:40px 20px;text-align:center;color:var(--text-muted)">No accounts</div>', [
      { label: 'Add account', onclick: async () => { closeGenericPanel(); const name = prompt('Account name:'); if (!name) return; const icon = prompt('Emoji:', '🏦') || '🏦'; const cur = prompt('Currency (USD):', 'USD') || 'USD'; const bal = prompt('Opening balance:', '0') || '0'; await window.ldb.put('accounts', { name, icon, currency: cur, openingBalance: bal }); await loadData(); await renderDashboard(); showToast('Account added'); }, primary: true },
    ]);
  }

  async function renderCategoriesPanel() {
    let html = '';
    for (const c of state.categories) {
      html += `<div class="tx-item" style="justify-content:space-between;">
        <div class="tx-left"><div class="tx-icon">${c.icon}</div><div class="tx-info"><div class="tx-cat">${c.name}</div><div class="tx-meta">${c.type}</div></div></div></div>`;
    }
    openGenericPanel('Categories', html || '<div style="padding:40px 20px;text-align:center;color:var(--text-muted)">No categories</div>', [
      { label: 'Add category', onclick: async () => { closeGenericPanel(); const name = prompt('Category name:'); if (!name) return; const type = prompt('Type (expense/income):', 'expense') || 'expense'; const icon = prompt('Emoji:', '🏷️') || '🏷️'; await window.ldb.put('categories', { name, type, icon, color: '#64748b' }); await loadData(); buildCategoryGrid(); showToast('Category added'); }, primary: true },
    ]);
  }

  async function renderCurrenciesPanel() {
    let html = '';
    for (const c of state.currencies) {
      html += `<div class="tx-item" style="justify-content:space-between;">
        <div class="tx-left"><div class="tx-info"><div class="tx-cat">${c.code}</div><div class="tx-meta">${c.symbol} · ${c.isMain ? 'Main' : 'Rate: ' + c.rateToMain}</div></div></div>
        <div class="tx-right"><button class="icon-btn" data-code="${c.code}" style="color:${c.isMain?'var(--primary)':'var(--text-muted)'}">${c.isMain ? '✓' : '★'}</button></div></div>`;
    }
    openGenericPanel('Currencies', html || '<p>No currencies</p>', [
      { label: 'Add currency', onclick: async () => { closeGenericPanel(); const code = prompt('Code (USD):', 'USD')?.toUpperCase(); if (!code) return; const sym = prompt('Symbol ($):', '$') || '$'; const rate = prompt('Rate to main:', '1') || '1'; await window.ldb.put('currencies', { code, symbol: sym, rateToMain: rate, isMain: false }); await loadData(); showToast('Currency added'); }, primary: true },
    ]);
  }

  async function processRecurring() {
    const today = new Date().toISOString().slice(0, 10);
    const due = state.recurring.filter(r => r.active && r.nextDueDate <= today);
    for (const r of due) {
      await window.ldb.put('transactions', { type: r.type, amount: r.amount, currency: r.currency, accountId: r.accountId, categoryId: r.categoryId, note: r.note, date: today, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), recurringId: r.id, isRecurringInstance: true });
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

  async function renderRecurringPanel() {
    await processRecurring();
    state.recurring = await window.ldb.getAll('recurring');
    let html = '';
    for (const r of state.recurring) {
      if (!r.active) continue;
      html += `<div class="tx-item" style="justify-content:space-between;">
        <div class="tx-left"><div class="tx-info"><div class="tx-cat">${r.note || (state.categories.find(c => c.id === r.categoryId)?.name || 'Item')}</div><div class="tx-meta">${r.frequency} · next ${r.nextDueDate} · ${fmtCurrency(r.amount, r.currency)}</div></div></div></div>`;
    }
    openGenericPanel('Recurring bills', html || '<div style="padding:40px 20px;text-align:center;color:var(--text-muted)">No recurring bills</div>', [
      { label: 'Add recurring', onclick: () => { closeGenericPanel(); openAddModal(state.activeType); if (txRecurring) txRecurring.checked = true; if (recurringPanel) recurringPanel.classList.remove('hidden'); }, primary: true },
    ]);
  }

  async function renderGoalsPanel() {
    let html = '';
    for (const g of state.goals) {
      const pct = Math.min(100, (parseFloat(g.currentAmount || 0) / parseFloat(g.targetAmount || 1)) * 100);
      html += `<div class="tx-item">
        <div class="tx-left" style="flex-direction:column;align-items:flex-start;">
          <div class="tx-cat">${g.name}</div>
          <div class="tx-meta">${fmtCurrency(g.currentAmount, g.currency)} / ${fmtCurrency(g.targetAmount, g.currency)} · ${g.targetDate}</div>
          <div style="height:6px;background:var(--border);border-radius:3px;margin-top:6px;width:100%;overflow:hidden;"><div style="height:100%;width:${pct}%;background:var(--primary);border-radius:3px;"></div></div>
        </div></div>`;
    }
    openGenericPanel('Savings goals', html || '<div style="padding:40px 20px;text-align:center;color:var(--text-muted)">No goals</div>', [
      { label: 'Add goal', onclick: async () => { closeGenericPanel(); const name = prompt('Goal name:'); if (!name) return; const target = prompt('Target amount:'); if (!target) return; const cur = prompt('Currency (USD):', 'USD') || 'USD'; const date = prompt('Target date (YYYY-MM-DD):', new Date().toISOString().slice(0,10)); await window.ldb.put('goals', { name, targetAmount: target, currentAmount: '0', currency: cur, targetDate: date || '' }); await loadData(); showToast('Goal created'); }, primary: true },
    ]);
  }

  async function renderInsightsPanel() {
    const txs = state.transactions.filter(t => t.type === 'expense');
    const byCat = {};
    for (const t of txs) byCat[t.categoryId] = (byCat[t.categoryId] || 0) + parseFloat(t.amount || 0);
    const sorted = Object.entries(byCat).sort((a, b) => b[1] - a[1]).slice(0, 5);
    const catMap = new Map(state.categories.map(c => [c.id, c]));
    let html = '<div style="padding:10px 16px;"><div class="tx-meta">Top spending categories</div>';
    for (const [cid, amt] of sorted) {
      const c = catMap.get(cid);
      html += `<div class="tx-item" style="padding:8px 10px;"><div class="tx-left"><div class="tx-info"><div class="tx-cat">${c?.name || '?'}</div><div class="tx-meta">${fmtCurrency(amt, 'USD')}</div></div></div><span style="color:var(--danger);font-weight:700">${fmtCurrency(amt, 'USD')}</span></div>`;
    }
    html += '</div>';
    openGenericPanel('Insights', html || '<p>No data yet</p>', []);
  }

  // ---------- Settings ----------
  function openSettings() {
    if (settingsPanel) settingsPanel.classList.add('open');
    if (settingsOverlay) settingsOverlay.style.display = 'block';
    if (sDark) sDark.checked = state.settings.darkMode === 'true' || state.settings.theme === 'dark';
    if (sCurrency) sCurrency.value = state.settings.currency;
    if (sWeekStart) sWeekStart.value = String(state.settings.weekStart);
    if (sBudgetMode) sBudgetMode.checked = state.settings.budgetMode === 'true';
    if (sBudgetPeriod) sBudgetPeriod.value = state.settings.budgetPeriod;
    if (sBudgetLimit) sBudgetLimit.value = state.settings.budgetLimit;
    if (sPasscode) sPasscode.checked = !!state.settings.passcode;
    if (sPasscodeTimeout) sPasscodeTimeout.value = String(state.settings.passcodeTimeout);
    if (budgetPeriodRow) budgetPeriodRow.style.display = state.settings.budgetMode === 'true' ? 'block' : 'none';
    if (budgetLimitRow) budgetLimitRow.style.display = state.settings.budgetMode === 'true' ? 'block' : 'none';
    if (passcodeTimeoutRow) passcodeTimeoutRow.style.display = state.settings.passcode === 'true' ? 'block' : 'none';
  }

  function closeSettings() { if (settingsPanel) settingsPanel.classList.remove('open'); if (settingsOverlay) settingsOverlay.style.display = 'none'; }
  if (settingsClose) settingsClose.addEventListener('click', closeSettings);
  if (settingsDone) settingsDone.addEventListener('click', closeSettings);
  if (settingsOverlay) settingsOverlay.addEventListener('click', (e) => { if (e.target === settingsOverlay) closeSettings(); });

  if (sDark) sDark.addEventListener('change', (e) => { applyTheme(e.target.checked ? 'dark' : 'light'); window.ldb.setSetting('darkMode', e.target.checked); window.ldb.setSetting('theme', e.target.checked ? 'dark' : 'light'); });
  if (sCurrency) sCurrency.addEventListener('change', (e) => { window.ldb.setSetting('currency', e.target.value); if (currencySym) currencySym.textContent = state.currencies.find(c => c.code === e.target.value)?.symbol || '$'; });
  if (sWeekStart) sWeekStart.addEventListener('change', (e) => window.ldb.setSetting('weekStart', e.target.value));
  if (sBudgetMode) sBudgetMode.addEventListener('change', (e) => { const on = e.target.checked; window.ldb.setSetting('budgetMode', on); if (budgetPeriodRow) budgetPeriodRow.style.display = on ? 'block' : 'none'; if (budgetLimitRow) budgetLimitRow.style.display = on ? 'block' : 'none'; renderDashboard(); });
  if (sBudgetPeriod) sBudgetPeriod.addEventListener('change', (e) => { window.ldb.setSetting('budgetPeriod', e.target.value); setPeriod(e.target.value); renderDashboard(); });
  if (sBudgetLimit) sBudgetLimit.addEventListener('change', (e) => { window.ldb.setSetting('budgetLimit', e.target.value.replace(/[^0-9.-]/g, '')); renderDashboard(); });
  if (sMonthStart) sMonthStart.addEventListener('change', (e) => { window.ldb.setSetting('monthStart', e.target.value); setPeriod(state.period.type); renderDashboard(); });
  if (sPasscode) {
    sPasscode.addEventListener('change', async (e) => {
      if (e.target.checked) {
        const pin = prompt('Set a 4-digit PIN:');
        if (!pin || !/^\d{4}$/.test(pin)) { e.target.checked = false; return; }
        await window.ldb.setSetting('passcode', pin);
        window.ldb.setSetting('passcodeTimeout', sPasscodeTimeout ? sPasscodeTimeout.value : '30');
        localStorage.setItem('lf_unlock', Date.now().toString());
      } else { await window.ldb.setSetting('passcode', null); }
      if (passcodeTimeoutRow) passcodeTimeoutRow.style.display = e.target.checked ? 'block' : 'none';
    });
  }
  if (sPasscodeTimeout) sPasscodeTimeout.addEventListener('change', (e) => window.ldb.setSetting('passcodeTimeout', e.target.value));

  if (btnExportJson) {
    btnExportJson.addEventListener('click', async () => {
      const data = {};
      for (const store of ['transactions','accounts','categories','currencies','budgets','recurring','goals','settings']) data[store] = await window.ldb.getAll(store);
      data.exportedAt = new Date().toISOString();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a'); a.href = url; a.download = 'ledgerflow-backup.json'; a.style.display = 'none';
      document.body.appendChild(a); a.click(); document.body.removeChild(a); URL.revokeObjectURL(url);
      showToast('JSON exported');
    });
  }

  if (btnExportCsv) {
    btnExportCsv.addEventListener('click', async () => {
      const txs = state.transactions;
      const rows = [['id','type','amount','account','category','note','date']];
      for (const t of txs) rows.push([t.id, t.type, t.amount, t.accountId, t.categoryId, t.note, t.date]);
      const csv = rows.map(r => r.map(v => String(v).includes(',') ? '"' + String(v).replace(/"/g,'""') + '"' : v).join(',')).join('\n');
      const blob = new Blob([csv], { type: 'text/csv' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a'); a.href = url; a.download = 'ledgerflow-transactions.csv'; a.style.display = 'none';
      document.body.appendChild(a); a.click(); document.body.removeChild(a); URL.revokeObjectURL(url);
      showToast('CSV exported');
    });
  }

  if (btnImport) btnImport.addEventListener('click', () => { if (fileImport) fileImport.click(); });
  if (fileImport) {
    fileImport.addEventListener('change', async (e) => {
      const file = e.target.files[0]; if (!file) return;
      try {
        const text = await file.text();
        if (file.name.endsWith('.json')) {
          const data = JSON.parse(text);
          for (const store of ['transactions','accounts','categories','currencies','budgets','recurring','goals','settings']) {
            if (data[store]) { await window.ldb.clearStore(store); for (const item of data[store]) await window.ldb.put(store, item); }
          }
          showToast('Imported ' + (data.transactions ? data.transactions.length : 0) + ' items');
        } else {
          showToast('CSV import not yet supported');
        }
        await loadData(); await renderDashboard(); closeSettings();
      } catch (err) { showToast('Import failed: ' + err.message); }
    });
  }

  if (btnClearData) {
    btnClearData.addEventListener('click', async () => {
      if (!confirm('WARNING: Delete ALL data? This cannot be undone.')) return;
      if (!confirm('Really delete everything?')) return;
      for (const store of ['transactions','accounts','categories','currencies','budgets','recurring','goals','settings']) await window.ldb.clearStore(store);
      await window.ldb.seedDefaults();
      state.settings = await window.ldb.loadSettings();
      applyTheme(state.settings.theme);
      setPeriod('month');
      await loadData();
      await renderDashboard();
      closeSettings();
      showToast('All data cleared');
    });
  }

  // ---------- Period toggle ----------
  if (btnPeriod) btnPeriod.addEventListener('click', () => {
    const newType = state.period.type === 'month' ? 'week' : 'month';
    setPeriod(newType);
    renderDashboard();
  });

  if (btnListToggle) btnListToggle.addEventListener('click', () => {
    const isHidden = listSection.style.display === 'none';
    if (listSection) listSection.style.display = isHidden ? 'flex' : 'none';
    const span = btnListToggle.querySelector('span');
    if (span) span.textContent = isHidden ? 'Chart' : 'List';
  });

  if (btnFilter) btnFilter.addEventListener('click', () => { showToast('Filter coming soon'); });

  // ---------- Onboarding ----------
  let onboardStep = 1;
  if (onboardBack) onboardBack.addEventListener('click', () => { if (onboardStep > 1) { onboardStep--; updateOnboard(); } });
  if (onboardNext) onboardNext.addEventListener('click', () => { if (onboardStep < 4) { onboardStep++; updateOnboard(); } else { finishOnboard(); } });
  if (onboardSkip) onboardSkip.addEventListener('click', finishOnboard);

  function updateOnboard() {
    document.querySelectorAll('#screen-onboard .step').forEach((el, i) => el.classList.toggle('active', i + 1 === onboardStep));
    if (onboardBack) onboardBack.style.display = onboardStep > 1 ? 'inline-block' : 'none';
    if (onboardNext) onboardNext.textContent = onboardStep === 4 ? 'Get started' : 'Next';
    if (onboardPage) onboardPage.textContent = onboardStep + ' / 4';
  }

  function showOnboard() { if (screenOnboard) screenOnboard.classList.add('active'); onboardStep = 1; updateOnboard(); }
  function hideOnboard() { if (screenOnboard) screenOnboard.classList.remove('active'); }
  async function finishOnboard() {
    await window.ldb.setSetting('firstRun', false);
    state.settings.firstRun = false;
    hideOnboard();
    showApp();
    await renderDashboard();
  }

  function showApp() { if (screenApp) screenApp.classList.add('active'); }
  function hideApp() { if (screenApp) screenApp.classList.remove('active'); }

  // ---------- Boot ----------
  async function boot() {
    try {
      await window.ldb.openDB();
      await window.ldb.seedDefaults();
      state.settings = await window.ldb.loadSettings();
      applyTheme(state.settings.theme);

      if (txDate) txDate.value = new Date().toISOString().slice(0, 10);

      setPeriod('month');
      await loadData();

      await window.auth.initAuth();

      const firstRun = state.settings.firstRun === 'true' || state.settings.firstRun === true;
      if (firstRun) { showOnboard(); } else { showApp(); await renderDashboard(); }
    } catch (err) {
      console.error('LedgerFlow boot error:', err);
      document.body.insertAdjacentHTML('afterbegin', `<div style="padding:20px;background:#fee2e2;color:#991b1b;border:1px solid #ef4444;border-radius:8px;font-family:sans-serif;max-width:600px;margin:40px auto;"><h3 style="margin:0 0 10px">LedgerFlow failed to start</h3><pre style="font-size:0.85em;white-space:pre-wrap;background:#fef2f2;padding:10px;border-radius:4px;">${String(err).replace(/</g,'&lt;')}</pre></div>`);
    }
  }

  // Wait for DOM, then boot
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }

  window.ldf = { state, renderDashboard, loadData, showView, openAddModal };
})();
