/* ============================================================
   LedgerFlow — add / edit transaction modal + calculator keypad
   ============================================================ */
(function () {
  'use strict';
  const LF = window.LF;
  const esc = LF.esc, ic = LF.icon, D = LF.dates;
  const actions = LF.actions = LF.actions || {};
  const forms = LF.forms = LF.forms || {};

  const txKeypad = [
    ['7'], ['8'], ['9'], ['back'],
    ['4'], ['5'], ['6'], ['op', '+'],
    ['1'], ['2'], ['3'], ['op', '-'],
    ['clear'], ['0'], ['.'], ['eq'],
  ];

  function freshCalc() { return { cur: '0', prev: null, op: null, overwrite: true }; }
  function calcReset(c) { c.cur = '0'; c.prev = null; c.op = null; c.overwrite = true; }
  function calcRound(n) { return Math.round((Number(n) + Number.EPSILON) * 100) / 100; }
  function calcPlain(n) { return String(calcRound(n)); }
  function calcOp(a, op, b) {
    if (op === '+') return a + b;
    if (op === '-') return a - b;
    return b;
  }
  function calcFromNumber(n) { const c = freshCalc(); c.cur = calcPlain(Number(n) || 0); c.overwrite = true; return c; }

  function calcPress(key) {
    const c = LF.tx.calc;
    if (key === 'clear') { calcReset(c); return; }
    if (key === 'back') {
      if (c.op && c.overwrite) { c.op = null; return; }
      if (c.overwrite) return;
      let s = c.cur.slice(0, -1);
      if (!s || s === '-') s = '0';
      c.cur = s;
      if (s === '0') { c.overwrite = true; }
      return;
    }
    if (key === 'eq') {
      if (c.op && c.prev != null) {
        const b = c.overwrite ? c.prev : (parseFloat(c.cur) || 0);
        c.cur = calcPlain(calcOp(c.prev, c.op, b));
        c.prev = null; c.op = null; c.overwrite = true;
      }
      return;
    }
    if (key.indexOf('op:') === 0) {
      const op = key.slice(3);
      if (c.op && !c.overwrite) {
        c.cur = calcPlain(calcOp(c.prev, c.op, parseFloat(c.cur) || 0));
      }
      c.prev = parseFloat(c.cur) || 0;
      c.op = op;
      c.overwrite = true;
      return;
    }
    if (key === '.') {
      if (c.overwrite) { c.cur = '0.'; c.overwrite = false; }
      else if (c.cur.indexOf('.') === -1) c.cur += '.';
      return;
    }
    if (/^\d$/.test(key)) {
      if (c.overwrite) { c.cur = key; c.overwrite = false; }
      else if (c.cur === '0') c.cur = key;
      else if (c.cur.replace(/[^0-9]/g, '').length < 9) c.cur += key;
    }
  }
  function calcValue() {
    const c = LF.tx.calc;
    if (c.op && c.prev != null) {
      const b = c.overwrite ? c.prev : (parseFloat(c.cur) || 0);
      return calcRound(calcOp(c.prev, c.op, b));
    }
    return calcRound(parseFloat(c.cur) || 0);
  }
  function calcExpr() {
    const c = LF.tx.calc;
    if (!c.op) return '';
    const sym = c.op === '-' ? '\u2212' : '+';
    return calcPlain(c.prev) + ' ' + sym + (c.overwrite ? '' : ' ' + c.cur);
  }
  LF.calcPress = calcPress;

  function repeatLabelFromSpec(spec) {
    return LF.labelRecurring({ frequency: spec.frequency, interval: spec.interval, unit: spec.unit });
  }
  function repeatSpec(d) {
    const r = d.repeat || {};
    if (!r.freq || r.freq === 'none') return null;
    if (r.freq === 'custom') return { frequency: 'custom', interval: Math.max(1, Math.min(999, parseInt(r.n, 10) || 1)), unit: r.unit || 'day' };
    return { frequency: r.freq, interval: 1, unit: null };
  }
  function pseudoTemplate(spec, startDate) {
    const sd = D.parseDate(startDate);
    return { frequency: spec.frequency, interval: spec.interval, unit: spec.unit, startDate: startDate, anchorDay: sd.getDate(), anchorMonth: sd.getMonth() };
  }
  function nextAfter(startDate, spec) { return LF.nextDateFor(pseudoTemplate(spec, startDate), startDate); }
  function nextAtOrAfter(startDate, spec) {
    const today = D.todayStr();
    if (startDate >= today) return startDate;
    const pseudo = pseudoTemplate(spec, startDate);
    let d = startDate, guard = 0;
    while (d < today && guard < 2000) { d = LF.nextDateFor(pseudo, d); guard++; }
    return d;
  }
  LF.repeatSpec = repeatSpec;
  LF.pseudoTemplate = pseudoTemplate;
  LF.nextAfter = nextAfter;
  LF.nextAtOrAfter = nextAtOrAfter;

  function defaultCategory(type) {
    const cats = LF.state.categories.filter((c) => c.type === type);
    return cats.length ? cats[0].id : null;
  }
  function lastAccountId() {
    let last = null;
    try { last = localStorage.getItem('lf_last_account'); } catch (e) {}
    const st = LF.state.accounts;
    if (last && st.some((a) => a.id === last)) return last;
    return st.length ? st[0].id : null;
  }
  function defaultToAccount(fromId) {
    const st = LF.state.accounts;
    const other = st.find((a) => a.id !== fromId);
    return other ? other.id : null;
  }

  function newDraft(opts) {
    const st = LF.state;
    const type = opts.type || 'expense';
    const from = lastAccountId();
    return {
      mode: opts.mode || 'add',
      id: null,
      type: type,
      calc: freshCalc(),
      accountId: from,
      toAccountId: type === 'transfer' ? defaultToAccount(from) : null,
      categoryId: type === 'transfer' ? null : defaultCategory(type),
      date: opts.date || D.todayStr(),
      note: '',
      repeat: { freq: opts.freq || 'none', n: 1, unit: 'month' },
      recurringId: null,
    };
  }

  function repeatSelectHTML(d) {
    if (d.mode === 'edit') return '';
    const r = d.repeat;
    const opts = [
      ['none', "Doesn't repeat"], ['daily', 'Every day'], ['weekly', 'Every week'],
      ['monthly', 'Every month'], ['yearly', 'Every year'], ['custom', 'Custom…'],
    ].filter(([v]) => !(d.mode === 'template' && v === 'none'));
    return '<div class="field"><label for="tx-repeat">Repeat</label><select class="select" id="tx-repeat" data-change="tx-repeat">'
      + opts.map(([v, l]) => '<option value="' + v + '"' + (r.freq === v ? ' selected' : '') + '>' + l + '</option>').join('')
      + '</select></div>';
  }

  function txHintHTML(d) {
    if (d.mode === 'edit') {
      if (d.recurringId) {
        return '<div class="tx-hint">' + ic('repeat') + '<span>This entry belongs to a recurring series. Changes here affect only this occurrence. '
          + '<button type="button" class="link-btn" data-action="edit-series" data-id="' + esc(d.recurringId) + '">Edit the series' + ic('chev-right') + '</button></span></div>';
      }
      return '';
    }
    const spec = repeatSpec(d);
    if (!spec) {
      return '<div class="tx-hint">' + ic('info') + '<span>Optional: add a note, or pick a repeat schedule to automate it.</span></div>';
    }
    const next = nextAtOrAfter(d.date, spec);
    const when = d.mode === 'template'
      ? (d.date >= D.todayStr() ? 'first entry on ' + D.fmtDate(d.date, { year: true }) : 'next entry on ' + D.fmtDate(next, { year: true }))
      : 'next entry on ' + D.fmtDate(nextAfter(d.date, spec), { year: true });
    return '<div class="tx-hint">' + ic('repeat') + '<span><b>' + esc(repeatLabelFromSpec(spec)) + '</b> · ' + esc(when) + '. '
      + (d.mode === 'template' ? '' : 'This entry is saved now; later ones post automatically.') + '</span></div>';
  }

  function catPickHTML(d) {
    if (d.type === 'transfer') {
      const from = LF.account(d.accountId), to = LF.account(d.toAccountId);
      let info = 'Transfers move money between your own accounts. They never count as income or spending.';
      if (from && to && from.currency !== to.currency) {
        const rate = (Number(LF.cur(to.currency).rate) || 1) / (Number(LF.cur(from.currency).rate) || 1);
        info += ' ' + from.currency + ' → ' + to.currency + ' converts automatically using your saved rate (' + LF.fmtNum(rate, 4) + ').';
      }
      return '<div class="pick-label">Transfer</div><div class="alert brand">' + ic('swap') + '<span>' + esc(info) + '</span></div>';
    }
    const cats = LF.state.categories.filter((c) => c.type === d.type);
    if (!cats.length) {
      return '<div class="pick-label">Category</div><div class="alert warn">' + ic('grid') + '<span>No ' + d.type + ' categories yet. Add one in Categories, then come back.</span></div>';
    }
    return '<div class="pick-label"><span>Category</span><small>' + cats.length + ' available</small></div>'
      + '<div class="cat-grid-pick" role="listbox" aria-label="Category">'
      + cats.map((c) => '<button type="button" class="cat-pick' + (d.categoryId === c.id ? ' active' : '') + '" style="--c:' + esc(c.color) + '" data-action="tx-pick-cat" data-id="' + esc(c.id) + '" role="option" aria-selected="' + (d.categoryId === c.id ? 'true' : 'false') + '">'
        + '<span class="cat-pick-ic">' + esc(c.icon) + '</span><span class="cat-pick-name">' + esc(c.name) + '</span></button>').join('')
      + '</div>';
  }

  function acctPickHTML(d) {
    const st = LF.state.accounts;
    if (!st.length) {
      return '<div class="pick-label">Account</div><div class="alert warn">' + ic('wallet') + '<span>No accounts yet. Add an account from the Accounts page first.</span></div>';
    }
    if (d.type === 'transfer') {
      if (st.length < 2) {
        return '<div class="pick-label">Accounts</div><div class="alert warn">' + ic('wallet') + '<span>Transfers need two accounts. Add another account from the Accounts page first.</span></div>';
      }
      const from = st.find((a) => a.id === d.accountId);
      const to = st.find((a) => a.id === d.toAccountId);
      const chip = (a, role, selected) => '<button type="button" class="acct-pick' + (selected ? ' active' : '') + '" data-action="tx-pick-account" data-role="' + role + '" data-id="' + esc(a.id) + '"><span class="em">' + esc(a.icon) + '</span>' + esc(a.name) + '</button>';
      return '<div class="pick-label" style="margin-top:12px">From account</div><div class="acct-pick-row">'
        + st.map((a) => (d.toAccountId !== a.id || a.id === d.accountId) ? chip(a, 'from', a.id === d.accountId) : '').join('') + '</div>'
        + '<div class="pick-label">To account</div><div class="acct-pick-row">'
        + st.map((a) => (d.accountId !== a.id || a.id === d.toAccountId) ? chip(a, 'to', a.id === d.toAccountId) : '').join('') + '</div>'
        + (from && to && from.currency !== to.currency ? '<div class="tx-hint">' + ic('info') + '<span>' + LF.moneyIn(calcValue(), from.currency) + ' from ' + esc(from.name) + ' adds ≈ ' + LF.moneyIn(calcValue() * (Number(LF.cur(to.currency).rate) || 1) / (Number(LF.cur(from.currency).rate) || 1), to.currency) + ' to ' + esc(to.name) + '.</span></div>' : '');
    }
    return '<div class="pick-label" style="margin-top:12px">Account <small>' + esc((st.find((a) => a.id === d.accountId) || {}).currency || LF.baseCode()) + '</small></div>'
      + '<div class="acct-pick-row">' + st.map((a) => '<button type="button" class="acct-pick' + (d.accountId === a.id ? ' active' : '') + '" data-action="tx-pick-account" data-role="from" data-id="' + esc(a.id) + '"><span class="em">' + esc(a.icon) + '</span>' + esc(a.name) + '</button>').join('') + '</div>';
  }

  function txModalHTML() {
    const d = LF.tx;
    const acc = LF.account(d.accountId);
    const curCode = acc ? acc.currency : (d.type === 'transfer' && LF.state.accounts[0] ? LF.state.accounts[0].currency : LF.baseCode());
    const sym = LF.cur(curCode).symbol || curCode;
    const title = d.mode === 'edit' ? 'Edit transaction' : d.mode === 'template' ? 'New recurring entry' : 'New transaction';
    const sub = d.mode === 'template' ? 'Choose a schedule — LedgerFlow posts it automatically.' : 'Log it in a couple of taps.';
    const typeBtn = (t, label, icon) => '<button type="button" class="' + (d.type === t ? 'active' : '') + '" data-action="tx-set-type" data-type="' + t + '" role="tab" aria-selected="' + (d.type === t ? 'true' : 'false') + '">' + ic(icon) + label + '</button>';
    let repeatExtra = '';
    if (d.mode !== 'edit') {
      repeatExtra = '<div class="custom-repeat" id="tx-custom-repeat" style="' + (d.repeat.freq === 'custom' ? '' : 'display:none') + '">'
        + '<input class="input" type="number" min="1" max="999" step="1" id="tx-repeat-n" value="' + esc(d.repeat.n || 1) + '" data-change="tx-repeat-n" aria-label="Repeat every N" />'
        + '<select class="select" id="tx-repeat-unit" data-change="tx-repeat-unit" aria-label="Repeat unit">'
        + [['day', 'day(s)'], ['week', 'week(s)'], ['month', 'month(s)']].map(([v, l]) => '<option value="' + v + '"' + ((d.repeat.unit || 'month') === v ? ' selected' : '') + '>' + l + '</option>').join('')
        + '</select></div>';
    }
    const saveLabel = d.mode === 'template' ? 'Create schedule' : 'Save transaction';
    return LF.headHTML(title, sub)
      + '<form class="modal-form" data-form="tx" novalidate autocomplete="off">'
      + '<div class="modal-body"><div class="tx-layout">'
      + '<div class="tx-col-left">'
      + '<div class="seg seg-block tx-types" role="tablist" aria-label="Transaction type">' + typeBtn('expense', 'Expense', 'arrow-ur') + typeBtn('income', 'Income', 'arrow-dl') + typeBtn('transfer', 'Transfer', 'swap') + '</div>'
      + '<div class="amount-box"><div class="amount-main"><span class="amount-cur" id="tx-cur">' + esc(sym) + '</span><span class="amount-val" id="tx-amt" aria-live="polite">' + esc(d.calc.cur) + '</span></div>'
      + '<button type="button" class="amount-clear" data-action="calc-clear">Clear</button></div>'
      + '<div class="amount-expr" id="tx-expr">' + esc(calcExpr()) + '</div>'
      + '<div class="calc-keypad" aria-label="Calculator keypad">'
      + txKeypad.map((k) => {
        if (k[0] === 'op') {
          const op = k[1];
          return '<button type="button" class="calc-key op" data-action="calc-key" data-key="op:' + op + '" aria-label="' + (op === '+' ? 'Plus' : 'Minus') + '">' + (op === '+' ? '+' : '\u2212') + '</button>';
        }
        if (k[0] === 'back') return '<button type="button" class="calc-key bs" data-action="calc-key" data-key="back" aria-label="Backspace">' + ic('backspace') + '</button>';
        if (k[0] === 'clear') return '<button type="button" class="calc-key cancel" data-action="calc-key" data-key="clear" aria-label="Clear amount">C</button>';
        if (k[0] === 'eq') return '<button type="button" class="calc-key eq" data-action="calc-key" data-key="eq" aria-label="Equals">=</button>';
        return '<button type="button" class="calc-key" data-action="calc-key" data-key="' + k[0] + '">' + k[0] + '</button>';
      }).join('')
      + '</div></div>'
      + '<div class="tx-col-right">'
      + '<div id="tx-cats-wrap">' + catPickHTML(d) + '</div>'
      + '<div id="tx-acct-wrap">' + acctPickHTML(d) + '</div>'
      + '<div class="tx-meta-grid">'
      + '<div class="field' + (d.mode === 'edit' ? ' span-2' : '') + '"><label for="tx-date">Date</label><input class="input" type="date" id="tx-date" value="' + esc(d.date) + '" data-change="tx-date" /></div>'
      + repeatSelectHTML(d)
      + '<div class="field span-2"><label for="tx-note">Note <span style="font-weight:500;color:var(--muted)">(optional)</span></label><input class="input" type="text" id="tx-note" maxlength="80" placeholder="e.g. Lunch with Sam" value="' + esc(d.note) + '" data-input="tx-note" /></div>'
      + '</div>'
      + repeatExtra
      + '<div id="tx-hint">' + txHintHTML(d) + '</div>'
      + '<div id="tx-error" class="tx-error"></div>'
      + '</div></div></div>'
      + '<div class="modal-foot">'
      + (d.mode === 'edit' ? '<button type="button" class="btn btn-danger-soft btn-sm spread" data-action="delete-tx">' + ic('trash') + 'Delete</button>' : '')
      + '<button type="button" class="btn btn-plain" data-action="modal-close">Cancel</button>'
      + '<button type="submit" class="btn btn-primary" id="tx-save">' + saveLabel + '</button>'
      + '</div></form>';
  }

  function updateAmountUI() {
    const d = LF.tx;
    if (!d) return;
    const amt = document.getElementById('tx-amt');
    const expr = document.getElementById('tx-expr');
    if (amt) amt.textContent = d.calc.cur;
    if (expr) expr.textContent = calcExpr();
  }
  function refreshTxPanel(preserveScroll) {
    const layers = LF.modalStack;
    const layer = layers[layers.length - 1];
    if (!layer) return;
    const panel = layer.querySelector('.tx-modal-panel');
    if (!panel) return;
    const body = panel.querySelector('.modal-body');
    const top = body ? body.scrollTop : 0;
    panel.innerHTML = txModalHTML();
    const nb = panel.querySelector('.modal-body');
    if (nb && preserveScroll) nb.scrollTop = top;
  }
  function updateTxHint() {
    const d = LF.tx;
    if (!d) return;
    const h = document.getElementById('tx-hint');
    if (h) h.innerHTML = txHintHTML(d);
    const wrap = document.getElementById('tx-acct-wrap');
    if (wrap && d.type === 'transfer') wrap.innerHTML = acctPickHTML(d);
  }
  function showTxError(msg) {
    const e = document.getElementById('tx-error');
    if (e) e.innerHTML = msg ? '<div class="alert danger">' + ic('info') + '<span>' + esc(msg) + '</span></div>' : '';
  }

  function openAddModal(type) {
    const t = type === 'transfer' || type === 'income' ? type : 'expense';
    LF.tx = newDraft({ type: t, mode: 'add' });
    LF.openModal(txModalHTML(), { panelClass: 'tx-modal-panel', label: 'New transaction' });
  }
  function openEditModal(id) {
    const tx = LF.state.transactions.find((t) => t.id === id);
    if (!tx) { LF.toast('Transaction not found', 'error'); return; }
    LF.tx = {
      mode: 'edit', id: tx.id, type: tx.type, calc: calcFromNumber(tx.amount),
      accountId: tx.accountId, toAccountId: tx.toAccountId || null, categoryId: tx.categoryId || null,
      date: tx.date, note: tx.note || '', repeat: { freq: 'none', n: 1, unit: 'month' }, recurringId: tx.recurringId || null,
    };
    LF.openModal(txModalHTML(), { panelClass: 'tx-modal-panel', label: 'Edit transaction' });
  }
  function openRecurringNew() {
    LF.tx = newDraft({ mode: 'template', type: 'expense', freq: 'monthly' });
    LF.openModal(txModalHTML(), { panelClass: 'tx-modal-panel', label: 'New recurring entry' });
  }
  LF.openAddModal = openAddModal;
  LF.openEditModal = openEditModal;
  LF.openRecurringNew = openRecurringNew;

  /* ---------- Actions ---------- */
  actions['open-add'] = function (el) { openAddModal(el.dataset.type || 'expense'); };
  actions['edit-tx'] = function (el) { openEditModal(el.dataset.id); };
  actions['open-recurring-new'] = function () { openRecurringNew(); };
  actions['calc-key'] = function (el) { if (!LF.tx) return; calcPress(el.dataset.key); updateAmountUI(); };
  actions['calc-clear'] = function () { if (!LF.tx) return; calcReset(LF.tx.calc); updateAmountUI(); };
  actions['tx-set-type'] = function (el) {
    const d = LF.tx; if (!d || d.mode === 'edit') return;
    const type = el.dataset.type;
    if (type === d.type) return;
    d.type = type;
    if (type === 'transfer') {
      d.categoryId = null;
      if (!d.toAccountId || d.toAccountId === d.accountId) d.toAccountId = defaultToAccount(d.accountId);
    } else {
      d.toAccountId = null;
      const cat = LF.category(d.categoryId);
      if (!cat || cat.type !== type) d.categoryId = defaultCategory(type);
    }
    refreshTxPanel(true);
  };
  actions['tx-pick-cat'] = function (el) {
    const d = LF.tx; if (!d) return;
    d.categoryId = el.dataset.id;
    el.parentElement.querySelectorAll('.cat-pick').forEach((b) => {
      const on = b === el;
      b.classList.toggle('active', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
  };
  actions['tx-pick-account'] = function (el) {
    const d = LF.tx; if (!d) return;
    const id = el.dataset.id, role = el.dataset.role;
    if (d.type === 'transfer') {
      if (role === 'from') { const old = d.accountId; d.accountId = id; if (d.toAccountId === id) d.toAccountId = old; }
      else { const old = d.toAccountId; d.toAccountId = id; if (d.accountId === id) d.accountId = old; }
    } else {
      d.accountId = id;
    }
    refreshTxPanel(true);
  };
  actions['edit-series'] = function (el) {
    const id = el.dataset.id;
    LF.closeAllModals();
    if (typeof LF.openRecurringEdit === 'function') LF.openRecurringEdit(id);
  };
  actions['delete-tx'] = function () {
    const d = LF.tx; if (!d || d.mode !== 'edit' || !d.id) return;
    LF.confirm({
      title: 'Delete this transaction?', danger: true, icon: 'trash', confirmLabel: 'Delete transaction',
      message: 'This entry will be removed from your accounts and reports. This cannot be undone.',
      onConfirm: async () => {
        await LDB.del('transactions', d.id);
        LF.state.transactions = LF.state.transactions.filter((t) => t.id !== d.id);
        LF.closeAllModals();
        LF.renderCurrentView();
        LF.toast('Transaction deleted', 'success');
      },
    });
  };

  /* ---------- Form submit ---------- */
  forms.tx = async function (form) {
    const d = LF.tx;
    if (!d) return;
    const amount = calcValue();
    if (!(amount > 0)) { showTxError('Enter an amount greater than zero.'); return; }
    if (!d.accountId) { showTxError('Choose an account first.'); return; }
    if (d.type === 'transfer') {
      if (!d.toAccountId) { showTxError('Choose the account to transfer to.'); return; }
      if (d.toAccountId === d.accountId) { showTxError('Pick two different accounts for a transfer.'); return; }
    } else if (!d.categoryId) {
      showTxError('Choose a category first.'); return;
    }
    if (!D.isDateStr(d.date)) { showTxError('Choose a valid date.'); return; }
    const st = LF.state;
    const amt = Math.round(amount * 100) / 100;
    const fromAcc = LF.account(d.accountId);
    const baseTx = { type: d.type, amount: amt, accountId: d.accountId };
    if (d.type === 'transfer') {
      const toAcc = LF.account(d.toAccountId);
      const rFrom = Number(LF.cur(fromAcc.currency).rate) || 1;
      const rTo = Number(LF.cur(toAcc.currency).rate) || 1;
      baseTx.toAccountId = d.toAccountId;
      baseTx.toAmount = Math.round(amt * rTo / rFrom * 100) / 100;
      baseTx.categoryId = null;
    } else {
      baseTx.categoryId = d.categoryId;
    }
    baseTx.note = (d.note || '').trim();
    baseTx.date = d.date;

    try {
      if (d.mode === 'edit') {
        const tx = st.transactions.find((t) => t.id === d.id);
        if (!tx) { showTxError('This transaction no longer exists.'); return; }
        Object.assign(tx, baseTx, { updatedAt: Date.now(), recurringId: tx.recurringId || null });
        if (!tx.recurringId) delete tx.recurringId;
        await LDB.put('transactions', tx);
        LF.closeModal();
        LF.renderCurrentView();
        LF.toast('Transaction updated', 'success');
        return;
      }

      const spec = repeatSpec(d);
      let recurringId = null;
      if (spec) {
        const sd = D.parseDate(d.date);
        const pseudo = pseudoTemplate(spec, d.date);
        const rec = {
          id: LF.uid('rec'), type: d.type, amount: amt, accountId: d.accountId,
          toAccountId: d.type === 'transfer' ? d.toAccountId : null,
          toAmountRule: d.type === 'transfer' ? null : undefined,
          categoryId: d.type === 'transfer' ? null : d.categoryId,
          note: baseTx.note, frequency: spec.frequency, interval: spec.interval, unit: spec.unit || null,
          startDate: d.date, anchorDay: sd.getDate(), anchorMonth: sd.getMonth(),
          nextDate: d.mode === 'template' ? nextAtOrAfter(d.date, spec) : nextAfter(d.date, spec),
          paused: false, createdAt: Date.now(),
        };
        delete rec.toAmountRule;
        if (d.mode === 'template') {
          await LDB.put('recurring', rec);
          st.recurring.push(rec);
          const created = await LF.processRecurring();
          LF.closeModal();
          LF.renderCurrentView();
          LF.toast(created > 0 ? 'Recurring entry created and posted' : 'Recurring entry scheduled', 'success');
          return;
        }
        await LDB.put('recurring', rec);
        st.recurring.push(rec);
        recurringId = rec.id;
      } else if (d.mode === 'template') {
        showTxError('Choose how often this entry should repeat.'); return;
      }

      const tx = Object.assign({ id: LF.uid('tx'), createdAt: Date.now() }, baseTx, recurringId ? { recurringId } : {});
      await LDB.put('transactions', tx);
      st.transactions.push(tx);
      try { localStorage.setItem('lf_last_account', d.accountId); } catch (e) {}
      if (spec) await LF.processRecurring();
      LF.closeModal();
      LF.renderCurrentView();
      LF.toast(spec ? 'Transaction saved · recurring schedule started' : 'Transaction saved', 'success');
    } catch (err) {
      console.error(err);
      showTxError('Could not save the transaction. Please try again.');
    }
  };

  /* ---------- Delegated change / input events for the modal ---------- */
  LF.txEvents = {
    input: function (el, e) {
      const d = LF.tx; if (!d) return;
      if (el.dataset.input === 'tx-note') d.note = el.value;
    },
    change: function (el) {
      const d = LF.tx; if (!d) return;
      const key = el.dataset.change;
      if (key === 'tx-date') { if (D.isDateStr(el.value)) { d.date = el.value; updateTxHint(); } }
      else if (key === 'tx-repeat') { d.repeat.freq = el.value; if (el.value === 'custom' && !d.repeat.n) d.repeat.n = 1; refreshTxPanel(true); }
      else if (key === 'tx-repeat-n') { d.repeat.n = Math.max(1, Math.min(999, parseInt(el.value, 10) || 1)); updateTxHint(); }
      else if (key === 'tx-repeat-unit') { d.repeat.unit = el.value; updateTxHint(); }
    },
  };

  /* ---------- Keyboard calculator support ---------- */
  document.addEventListener('keydown', function (e) {
    if (!LF.tx || !LF.modalStack.length) return;
    const top = LF.modalStack[LF.modalStack.length - 1];
    const panel = top.querySelector('.tx-modal-panel');
    if (!panel) return;
    const target = e.target;
    const tag = (target && target.tagName ? target.tagName : '').toLowerCase();
    if (tag === 'input' || tag === 'select' || tag === 'textarea' || tag === 'button') return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    let key = null;
    if (/^\d$/.test(e.key)) key = e.key;
    else if (e.key === '.') key = '.';
    else if (e.key === '+') key = 'op:+';
    else if (e.key === '-') key = 'op:-';
    else if (e.key === 'Backspace') key = 'back';
    else if (e.key === '=' || e.key === 'Enter') key = 'eq';
    if (key) {
      e.preventDefault();
      calcPress(key);
      updateAmountUI();
    }
  });
})();
