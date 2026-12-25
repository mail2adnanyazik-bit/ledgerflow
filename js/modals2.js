/* ============================================================
   LedgerFlow — modals part 2: goals, recurring edit, currencies,
   PIN lock, onboarding setup
   ============================================================ */
(function () {
  'use strict';
  const LF = window.LF;
  const esc = LF.esc, ic = LF.icon, D = LF.dates;
  const actions = LF.actions = LF.actions || {};
  const forms = LF.forms = LF.forms || {};
  const changes = LF.change = LF.change || {};
  const inputs = LF.input = LF.input || {};

  const ICONS = LF.PICK_ICONS, COLORS = LF.PICK_COLORS;
  const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;
  const numOr = (v, fb) => { const n = parseFloat(v); return isFinite(n) ? n : fb; };
  const rateStr = (n) => { const v = Number(n); return isFinite(v) ? String(Math.round(v * 1e6) / 1e6) : ''; };

  /* ============ Goals ============ */
  function goalPickers(icon, color, name) {
    const preview = '<div class="picker-preview"><span class="pick-preview-tile" data-preview style="background:' + LF.hexA(color, .16) + ';color:' + color + '">' + esc(icon) + '</span>'
      + '<span><b>' + esc(name || 'Preview') + '</b><small>Pick an icon and a color — this is how it shows in lists.</small></span></div>';
    const iconGrid = '<div class="field"><span class="field-label">Icon</span><div class="icon-pick-grid" data-picker="icon">'
      + ICONS.map((i) => '<button type="button" class="icon-pick' + (i === icon ? ' active' : '') + '" data-action="pick-icon" data-value="' + esc(i) + '" aria-label="Icon ' + esc(i) + '">' + esc(i) + '</button>').join('') + '</div></div>';
    const colorRow = '<div class="field"><span class="field-label">Color</span><div class="color-pick-row" data-picker="color">'
      + COLORS.map((c) => '<button type="button" class="color-pick' + (c === color ? ' active' : '') + '" style="background:' + c + '" data-action="pick-color" data-value="' + c + '" aria-label="Color ' + c + '"></button>').join('') + '</div></div>';
    return preview + iconGrid + colorRow;
  }

  LF.openGoalModal = function (id) {
    const g = id ? LF.state.goals.find((x) => x.id === id) : null;
    const editing = !!g;
    const icon = g ? g.icon : '🎯';
    const color = g ? g.color : COLORS[(LF.state.goals.length + 2) % COLORS.length];
    const body = '<div class="form-grid">'
      + '<div class="field span-2"><label for="fg-name">Goal name</label><input class="input" id="fg-name" name="name" type="text" maxlength="40" placeholder="e.g. Japan trip, Emergency fund" value="' + esc(g ? g.name : '') + '" autofocus /></div>'
      + '<div class="field"><label for="fg-target">Target amount (' + esc(LF.baseCode()) + ')</label><input class="input" id="fg-target" name="target" type="number" min="0" step="0.01" inputmode="decimal" placeholder="0.00" value="' + esc(g ? g.target : '') + '" /></div>'
      + (editing ? '' : '<div class="field"><label for="fg-saved">Already saved <span style="font-weight:500;color:var(--muted)">(optional)</span></label><input class="input" id="fg-saved" name="saved" type="number" min="0" step="0.01" inputmode="decimal" placeholder="0.00" value="0" /></div>')
      + '<div class="field' + (editing ? ' span-2' : '') + '"><label for="fg-date">Target date <span style="font-weight:500;color:var(--muted)">(optional)</span></label><input class="input" id="fg-date" name="targetDate" type="date" value="' + esc(g && g.targetDate ? g.targetDate : '') + '" /></div>'
      + '</div>'
      + '<div class="field-gap" style="margin-top:16px">' + goalPickers(icon, color, g ? g.name : 'New goal') + '</div>'
      + '<input type="hidden" name="icon" value="' + esc(icon) + '" /><input type="hidden" name="color" value="' + esc(color) + '" />';
    LF.openModal(LF.modalFormHTML({
      title: editing ? 'Edit goal' : 'New savings goal',
      sub: editing ? 'Adjust the target or deadline. Use Add money / Withdraw on the card to change what is saved.' : 'Give your savings a name and a number to aim for.',
      form: 'goal', id: editing ? g.id : '', body, submit: editing ? 'Save changes' : 'Create goal',
    }), { panelClass: 'modal-lg', label: editing ? 'Edit goal' : 'New goal' });
  };

  forms.goal = async function (form) {
    const id = form.dataset.id || null;
    const existing = id ? LF.state.goals.find((g) => g.id === id) : null;
    const fd = new FormData(form);
    const name = String(fd.get('name') || '').trim().slice(0, 40);
    if (!name) { LF.showFormError('Give your goal a name.'); return; }
    const target = round2(numOr(fd.get('target'), 0));
    if (!(target > 0)) { LF.showFormError('Enter a target amount greater than zero.'); return; }
    const targetDate = String(fd.get('targetDate') || '');
    if (targetDate && !D.isDateStr(targetDate)) { LF.showFormError('Choose a valid target date, or leave it empty.'); return; }
    let saved = existing ? (Number(existing.saved) || 0) : numOr(fd.get('saved'), 0);
    if (saved < 0) saved = 0;
    const goal = {
      id: existing ? existing.id : LF.uid('goal'), name, target, saved: round2(saved),
      targetDate: targetDate || null, icon: String(fd.get('icon') || '🎯'), color: String(fd.get('color') || '#0f8f6b'),
      createdAt: existing && existing.createdAt ? existing.createdAt : Date.now(),
    };
    try {
      await LDB.put('goals', goal);
      if (existing) LF.state.goals = LF.state.goals.map((g) => (g.id === goal.id ? goal : g));
      else LF.state.goals.push(goal);
      LF.closeModal();
      LF.renderCurrentView();
      LF.toast(existing ? 'Goal updated' : 'Goal created', 'success');
    } catch (err) { console.error(err); LF.showFormError('Could not save the goal. Please try again.'); }
  };

  function goalMoneyModal(g, mode) {
    const adding = mode === 'add';
    const saved = Number(g.saved) || 0, target = Math.max(1, Number(g.target) || 1);
    const pct = Math.min(100, Math.round((saved / target) * 100));
    const body = '<div class="alert brand" style="margin-bottom:14px">' + ic(adding ? 'arrow-dl' : 'arrow-ur')
      + '<span>' + esc(g.icon + ' ' + g.name) + ' · <b>' + LF.money(saved) + '</b> saved of ' + LF.money(Number(g.target) || 0) + ' (' + pct + '%)</span></div>'
      + '<div class="field"><label for="fm-amount">Amount to ' + (adding ? 'add' : 'withdraw') + ' (' + esc(LF.baseCode()) + ')</label>'
      + '<input class="input" id="fm-amount" name="amount" type="number" min="0" step="0.01" inputmode="decimal" placeholder="0.00" autofocus /></div>'
      + '<div class="field-hint" style="margin-top:8px">' + (adding ? 'Track what you set aside — no account transaction is created.' : 'This lowers the amount saved toward this goal.') + '</div>';
    LF.openModal(LF.modalFormHTML({
      title: (adding ? 'Add to ' : 'Withdraw from ') + g.name, form: 'goalmoney',
      id: g.id, mode: adding ? 'add' : 'withdraw', body, submit: adding ? 'Add to goal' : 'Withdraw',
    }), { panelClass: 'modal-sm', label: 'Goal money' });
  }

  forms.goalmoney = async function (form) {
    const g = LF.state.goals.find((x) => x.id === form.dataset.id);
    if (!g) { LF.showFormError('This goal no longer exists.'); return; }
    const fd = new FormData(form);
    const amount = round2(numOr(fd.get('amount'), 0));
    if (!(amount > 0)) { LF.showFormError('Enter an amount greater than zero.'); return; }
    const saved = Number(g.saved) || 0;
    const adding = form.dataset.mode === 'add';
    if (!adding && amount > saved + 0.004) { LF.showFormError('You only have ' + LF.money(saved) + ' saved in this goal.'); return; }
    g.saved = adding ? round2(saved + amount) : round2(Math.max(0, saved - amount));
    try {
      await LDB.put('goals', g);
      LF.closeModal();
      LF.renderCurrentView();
      LF.toast(adding ? 'Added ' + LF.money(amount) + ' to ' + g.name : 'Withdrew ' + LF.money(amount) + ' from ' + g.name, 'success');
    } catch (err) { console.error(err); LF.showFormError('Could not update the goal. Please try again.'); }
  };

  actions['open-goal-add'] = function () { LF.openGoalModal(); };
  actions['open-goal-edit'] = function (el) { LF.openGoalModal(el.dataset.id); };
  actions['goal-add-money'] = function (el) { const g = LF.state.goals.find((x) => x.id === el.dataset.id); if (g) goalMoneyModal(g, 'add'); };
  actions['goal-withdraw'] = function (el) { const g = LF.state.goals.find((x) => x.id === el.dataset.id); if (g) goalMoneyModal(g, 'withdraw'); };
  actions['delete-goal'] = function (el) {
    const g = LF.state.goals.find((x) => x.id === el.dataset.id);
    if (!g) return;
    LF.confirm({
      title: 'Delete goal?', danger: true, icon: 'trash', confirmLabel: 'Delete goal',
      message: '<b>' + esc(g.icon + ' ' + g.name) + '</b>' + ((Number(g.saved) || 0) > 0 ? ' with ' + LF.money(Number(g.saved)) + ' set aside' : '') + ' will be removed. No account balances change.',
      onConfirm: async () => {
        await LDB.del('goals', g.id);
        LF.state.goals = LF.state.goals.filter((x) => x.id !== g.id);
        LF.renderCurrentView();
        LF.toast('Goal deleted', 'success');
      },
    });
  };

  /* ============ Recurring edit ============ */
  function nextOnOrAfter(rec, fromDate) {
    const start = rec.startDate || rec.nextDate || fromDate;
    const pseudo = {
      frequency: rec.frequency, interval: Math.max(1, parseInt(rec.interval, 10) || 1), unit: rec.unit || null,
      startDate: start, anchorDay: rec.anchorDay || D.parseDate(start).getDate(),
      anchorMonth: rec.anchorMonth != null ? rec.anchorMonth : D.parseDate(start).getMonth(),
    };
    let d = start, guard = 0;
    while (d < fromDate && guard < 5000) {
      const n = LF.nextDateFor(pseudo, d);
      if (!n || n <= d) break;
      d = n; guard++;
    }
    return d;
  }
  LF.nextOnOrAfter = nextOnOrAfter;

  LF.openRecurringEdit = function (id) {
    const rec = LF.state.recurring.find((r) => r.id === id);
    if (!rec) { LF.toast('Recurring entry not found', 'error'); return; }
    const accounts = LF.state.accounts;
    const acc = LF.account(rec.accountId);
    const cur = acc ? acc.currency : LF.baseCode();
    const accOpts = accounts.map((a) => [a.id, a.name + ' · ' + a.currency]);
    const cats = LF.state.categories.filter((c) => c.type === rec.type).sort((a, b) => a.name.localeCompare(b.name)).map((c) => [c.id, c.name]);
    const freq = rec.frequency || 'monthly';
    const typeNames = { expense: 'Expense series', income: 'Income series', transfer: 'Transfer series' };
    const body = '<div class="rec-type-badge"><span class="badge brand">' + ic('repeat') + esc(typeNames[rec.type] || 'Series') + '</span></div>'
      + '<div class="form-grid">'
      + '<div class="field"><label for="fr-amount">Amount (' + esc(cur) + ')</label><input class="input" id="fr-amount" name="amount" type="number" min="0" step="0.01" inputmode="decimal" value="' + esc(rec.amount) + '" autofocus /></div>'
      + '<div class="field"><label for="fr-account">' + (rec.type === 'transfer' ? 'From account' : 'Account') + '</label><select class="select" id="fr-account" name="accountId">' + LF.optionsHTML(accOpts, rec.accountId) + '</select></div>'
      + (rec.type === 'transfer'
        ? '<div class="field"><label for="fr-to">To account</label><select class="select" id="fr-to" name="toAccountId">' + LF.optionsHTML(accOpts.filter(([v]) => v !== rec.accountId), rec.toAccountId) + '</select></div>'
        : '<div class="field"><label for="fr-cat">Category</label><select class="select" id="fr-cat" name="categoryId">' + LF.optionsHTML(cats, rec.categoryId) + '</select></div>')
      + '<div class="field"><label for="fr-freq">Repeats</label><select class="select" id="fr-freq" name="frequency" data-change="rec-freq">'
      + LF.optionsHTML([['daily', 'Every day'], ['weekly', 'Every week'], ['monthly', 'Every month'], ['yearly', 'Every year'], ['custom', 'Custom…']], freq) + '</select></div>'
      + '<div class="field"><label for="fr-next">Next entry date</label><input class="input" id="fr-next" name="nextDate" type="date" value="' + esc(rec.nextDate || D.todayStr()) + '" /></div>'
      + '<div class="field span-2" id="fr-custom-row"' + (freq === 'custom' ? '' : ' hidden') + '><label for="fr-n">Repeat every</label><div class="form-row">'
      + '<input class="input" style="width:96px;flex:none" id="fr-n" name="interval" type="number" min="1" max="999" step="1" value="' + esc(rec.interval || 1) + '" />'
      + '<select class="select" style="flex:1" name="unit" id="fr-unit">' + LF.optionsHTML([['day', 'Day(s)'], ['week', 'Week(s)'], ['month', 'Month(s)']], rec.unit || 'month') + '</select></div></div>'
      + '<div class="field span-2"><label for="fr-note">Note <span style="font-weight:500;color:var(--muted)">(optional)</span></label><input class="input" id="fr-note" name="note" type="text" maxlength="80" value="' + esc(rec.note || '') + '" /></div>'
      + '</div>'
      + '<div class="alert brand" style="margin-top:14px">' + ic('info') + '<span>Future entries use these settings. Transactions already posted from this series stay untouched. To change the type, delete this series and create a new one.</span></div>';
    LF.openModal(LF.modalFormHTML({
      title: 'Edit recurring entry', sub: LF.labelRecurring(rec) + ' · started ' + D.fmtDate(rec.startDate || rec.nextDate, { year: true }),
      form: 'recurring', id: rec.id, body, submit: 'Save changes',
    }), { panelClass: 'modal-lg', label: 'Edit recurring entry' });
  };

  changes['rec-freq'] = function (el) {
    const row = document.getElementById('fr-custom-row');
    if (row) row.hidden = el.value !== 'custom';
  };

  forms.recurring = async function (form) {
    const rec = LF.state.recurring.find((r) => r.id === form.dataset.id);
    if (!rec) { LF.showFormError('This recurring entry no longer exists.'); return; }
    const fd = new FormData(form);
    const amount = round2(numOr(fd.get('amount'), 0));
    if (!(amount > 0)) { LF.showFormError('Enter an amount greater than zero.'); return; }
    const accountId = String(fd.get('accountId') || '');
    if (!LF.account(accountId)) { LF.showFormError('Choose an account.'); return; }
    let toAccountId = null, categoryId = null;
    if (rec.type === 'transfer') {
      toAccountId = String(fd.get('toAccountId') || '');
      if (!toAccountId || toAccountId === accountId || !LF.account(toAccountId)) { LF.showFormError('Pick two different accounts for the transfer.'); return; }
    } else {
      categoryId = String(fd.get('categoryId') || '');
      const cat = LF.category(categoryId);
      if (!cat || cat.type !== rec.type) { LF.showFormError('Choose a valid category.'); return; }
    }
    const freqRaw = String(fd.get('frequency') || '');
    const frequency = ['daily', 'weekly', 'monthly', 'yearly', 'custom'].indexOf(freqRaw) !== -1 ? freqRaw : 'monthly';
    let interval = 1, unit = null;
    if (frequency === 'custom') {
      interval = Math.max(1, Math.min(999, parseInt(fd.get('interval'), 10) || 1));
      const u = String(fd.get('unit') || 'month');
      unit = ['day', 'week', 'month'].indexOf(u) !== -1 ? u : 'month';
    }
    const nextDate = String(fd.get('nextDate') || '');
    if (!D.isDateStr(nextDate)) { LF.showFormError('Choose a valid next entry date.'); return; }
    const d = D.parseDate(nextDate);
    const updated = Object.assign({}, rec, {
      amount, accountId, toAccountId, categoryId, frequency, interval, unit, nextDate,
      note: String(fd.get('note') || '').trim().slice(0, 80),
      anchorDay: d.getDate(), anchorMonth: d.getMonth(), startDate: rec.startDate || nextDate,
    });
    try {
      await LDB.put('recurring', updated);
      LF.state.recurring = LF.state.recurring.map((r) => (r.id === updated.id ? updated : r));
      try { await LF.processRecurring(); } catch (e) { console.error(e); }
      LF.closeModal();
      LF.renderCurrentView();
      LF.toast('Recurring entry updated', 'success');
    } catch (err) { console.error(err); LF.showFormError('Could not save the recurring entry. Please try again.'); }
  };

  actions['open-recurring-edit'] = function (el) { LF.openRecurringEdit(el.dataset.id); };

  actions['toggle-recurring'] = async function (el) {
    const rec = LF.state.recurring.find((r) => r.id === el.dataset.id);
    if (!rec) return;
    try {
      if (!rec.paused) {
        rec.paused = true;
        await LDB.put('recurring', rec);
        LF.renderCurrentView();
        LF.toast('Recurring entry paused', 'success');
      } else {
        rec.paused = false;
        rec.nextDate = nextOnOrAfter(rec, D.todayStr());
        await LDB.put('recurring', rec);
        try { await LF.processRecurring(); } catch (e) { console.error(e); }
        LF.renderCurrentView();
        LF.toast('Recurring entry resumed', 'success');
      }
    } catch (err) { console.error(err); LF.toast('Could not update the schedule', 'error'); }
  };

  actions['delete-recurring'] = function (el) {
    const rec = LF.state.recurring.find((r) => r.id === el.dataset.id);
    if (!rec) return;
    const posted = LF.state.transactions.filter((t) => t.recurringId === rec.id).length;
    LF.confirm({
      title: 'Delete recurring entry?', danger: true, icon: 'trash', confirmLabel: 'Delete schedule',
      message: 'Future entries stop being created.' + (posted ? ' The ' + posted + ' transaction' + (posted === 1 ? '' : 's') + ' already posted stay in your history.' : ''),
      onConfirm: async () => {
        await LDB.del('recurring', rec.id);
        LF.state.recurring = LF.state.recurring.filter((r) => r.id !== rec.id);
        const postedTxs = LF.state.transactions.filter((t) => t.recurringId === rec.id);
        if (postedTxs.length) {
          postedTxs.forEach((t) => { delete t.recurringId; });
          await LDB.putMany('transactions', postedTxs);
        }
        LF.renderCurrentView();
        LF.toast('Recurring entry deleted', 'success');
      },
    });
  };

  /* ============ Currencies manager ============ */
  LF.openCurrenciesModal = function () {
    const base = LF.baseCode();
    const list = LF.state.currencies.slice().sort((a, b) => {
      if (a.code === 'USD' && b.code !== 'USD') return -1;
      if (b.code === 'USD' && a.code !== 'USD') return 1;
      if (a.code === base && b.code !== base) return -1;
      if (b.code === base && a.code !== base) return 1;
      return a.code.localeCompare(b.code);
    });
    const rows = list.map((c) => '<div class="cur-row" data-code="' + esc(c.code) + '" data-search="' + esc((c.code + ' ' + c.name + ' ' + c.symbol).toLowerCase()) + '">'
      + '<div class="cur-info"><span class="cur-code">' + esc(c.code) + '</span>' + (c.code === base ? '<span class="badge brand">Base</span>' : '')
      + '<span class="cur-name">' + esc(c.name) + '</span></div>'
      + '<div class="cur-rate-wrap"><input class="input" type="number" min="0.000001" step="any" inputmode="decimal" value="' + rateStr(c.rate) + '" data-change="cur-rate" data-code="' + esc(c.code) + '" aria-label="' + esc(c.code) + ' per US dollar"' + (c.code === 'USD' ? ' disabled title="USD is the fixed reference"' : '') + ' /><span>per USD</span></div></div>').join('');
    const html = LF.headHTML('Currencies & exchange rates', LF.state.currencies.length + ' currencies · manual rates, stored on this device')
      + '<div class="modal-body"><div class="input-group cur-search">' + ic('search') + '<input class="input" type="search" id="cur-search" placeholder="Search currency code or name…" data-input="cur-search" aria-label="Search currencies" /></div>'
      + '<div class="cur-list" id="cur-list">' + rows + '</div>'
      + '<div class="cur-empty" id="cur-empty" hidden>No currencies match your search.</div>'
      + '<div class="alert" style="margin-top:12px">' + ic('info') + '<span>Rates are units of each currency per 1 US dollar (USD = 1). Changes apply right away to accounts, budgets, goals and totals. "Reset rates" restores the built-in defaults.</span></div></div>'
      + '<div class="modal-foot"><button type="button" class="btn btn-ghost btn-sm spread" data-action="reset-rates">' + ic('refresh') + 'Reset rates</button><button type="button" class="btn btn-primary" data-action="modal-close">Done</button></div>';
    LF.openModal(html, { panelClass: 'modal-lg', label: 'Currencies & exchange rates' });
  };

  inputs['cur-search'] = function (el) {
    const q = el.value.trim().toLowerCase();
    const rows = document.querySelectorAll('#cur-list .cur-row');
    let shown = 0;
    rows.forEach((r) => {
      const hit = !q || (r.dataset.search || '').indexOf(q) !== -1;
      r.hidden = !hit;
      if (hit) shown++;
    });
    const empty = document.getElementById('cur-empty');
    if (empty) empty.hidden = shown > 0;
  };

  changes['cur-rate'] = async function (el) {
    const code = el.dataset.code;
    const c = LF.state.currencies.find((x) => x.code === code);
    if (!c) return;
    if (code === 'USD') { el.value = '1'; return; }
    const val = parseFloat(el.value);
    if (!(val > 0)) { el.value = rateStr(c.rate); LF.toast('Rate must be greater than zero', 'error'); return; }
    const next = Math.round(val * 1e6) / 1e6;
    el.value = rateStr(next);
    if (next === c.rate) return;
    c.rate = next;
    try {
      await LDB.put('currencies', c);
      if (LF.ui.view) LF.renderCurrentView();
      LF.toast(code + ' rate updated', 'success');
    } catch (err) { console.error(err); LF.toast('Could not save the rate', 'error'); }
  };

  actions['open-currencies'] = function () { LF.openCurrenciesModal(); };

  actions['reset-rates'] = function () {
    const defaults = new Map((window.LF_CURRENCIES || []).map(([code, , , rate]) => [code, rate]));
    LF.confirm({
      title: 'Reset exchange rates?', icon: 'refresh', confirmLabel: 'Reset rates',
      message: 'All manual exchange rates go back to the built-in defaults. Transactions and balances are not changed.',
      onConfirm: async () => {
        const rows = [];
        LF.state.currencies.forEach((c) => { if (defaults.has(c.code)) { c.rate = defaults.get(c.code); rows.push(c); } });
        await LDB.putMany('currencies', rows);
        document.querySelectorAll('#cur-list .cur-row').forEach((row) => {
          const c = LF.state.currencies.find((x) => x.code === row.dataset.code);
          const input = row.querySelector('input[data-change="cur-rate"]');
          if (c && input) input.value = rateStr(c.rate);
        });
        LF.renderCurrentView();
        LF.toast('Exchange rates reset', 'success');
      },
    });
  };

  /* ============ PIN lock modals ============ */
  function pinField(label, name, autofocus) {
    return '<div class="field"><label for="pin-' + name + '">' + label + '</label>'
      + '<input class="input pin-input" id="pin-' + name + '" name="' + name + '" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="4" autocomplete="off" placeholder="••••" data-input="pin-digits"' + (autofocus ? ' autofocus' : '') + ' /></div>';
  }
  inputs['pin-digits'] = function (el) {
    const v = el.value.replace(/\D/g, '').slice(0, 4);
    if (el.value !== v) el.value = v;
  };

  const PIN_COPY = {
    setup: ['Create a PIN', 'Choose 4 digits you will remember. There is no recovery if you forget it.'],
    change: ['Change PIN', 'Confirm your current PIN, then choose a new 4-digit PIN.'],
    remove: ['Remove PIN', 'Enter your current PIN to turn off the app lock.'],
  };

  LF.openPinModal = function (mode) {
    const m = PIN_COPY[mode] ? mode : 'setup';
    let body = '<div class="field-gap">';
    if (m !== 'setup') body += pinField('Current PIN', 'currentPin', true);
    if (m !== 'remove') {
      body += pinField('New 4-digit PIN', 'newPin', m === 'setup');
      body += pinField('Confirm new PIN', 'confirmPin', false);
    }
    body += '</div>';
    if (m === 'remove') body += '<div class="alert warn" style="margin-top:12px">' + ic('shield') + '<span>LedgerFlow will open without asking for a PIN.</span></div>';
    else if (m === 'setup') body += '<div class="alert brand" style="margin-top:12px">' + ic('info') + '<span>Auto-lock is set to 5 minutes by default — change it in Settings after creating your PIN.</span></div>';
    LF.openModal(LF.modalFormHTML({
      title: PIN_COPY[m][0], sub: PIN_COPY[m][1], form: 'pin', mode: m, body,
      submit: m === 'remove' ? 'Remove PIN' : m === 'setup' ? 'Enable PIN lock' : 'Update PIN',
    }), { panelClass: 'modal-sm', label: PIN_COPY[m][0] });
  };

  forms.pin = async function (form) {
    const mode = form.dataset.mode;
    const fd = new FormData(form);
    const clean = (v) => String(v || '').replace(/\D/g, '');
    try {
      if (mode !== 'setup') {
        const cur = clean(fd.get('currentPin'));
        if (!/^\d{4}$/.test(cur)) { LF.showFormError('Enter your 4-digit current PIN.'); return; }
        const ok = await LFAuth.verifyPin(cur);
        if (!ok) { LF.showFormError('That PIN is incorrect. Try again.'); return; }
        if (mode === 'remove') {
          await LFAuth.removePin();
          LF.state.settings.pinHash = null; LF.state.settings.pinSalt = null;
          LF.closeModal();
          LF.renderCurrentView();
          LF.toast('PIN lock removed', 'success');
          return;
        }
      }
      if (mode !== 'remove') {
        const p1 = clean(fd.get('newPin')), p2 = clean(fd.get('confirmPin'));
        if (!/^\d{4}$/.test(p1)) { LF.showFormError('Your PIN must be exactly 4 digits.'); return; }
        if (p1 !== p2) { LF.showFormError('The two PINs do not match.'); return; }
        if (mode === 'change' && p1 === clean(fd.get('currentPin'))) { LF.showFormError('Choose a PIN that differs from your current one.'); return; }
        await LFAuth.setPin(p1);
        try { LF.state.settings = await LDB.getSettings(); } catch (e) {}
        LF.closeModal();
        LF.renderCurrentView();
        LF.toast(mode === 'setup' ? 'PIN lock enabled' : 'PIN updated', 'success');
      }
    } catch (err) { console.error(err); LF.showFormError('Could not update the PIN. Please try again.'); }
  };

  actions['pin-setup'] = function () { LF.openPinModal('setup'); };
  actions['pin-change'] = function () { LF.openPinModal('change'); };
  actions['pin-remove'] = function () { LF.openPinModal('remove'); };

  /* ============ Onboarding setup ============ */
  const REGION_CURRENCY = {
    US: 'USD', PR: 'USD', GB: 'GBP', CA: 'CAD', AU: 'AUD', NZ: 'NZD', JP: 'JPY', KR: 'KRW', CN: 'CNY', HK: 'HKD', TW: 'TWD', SG: 'SGD',
    IN: 'INR', PK: 'PKR', BD: 'BDT', LK: 'LKR', NP: 'NPR', BR: 'BRL', MX: 'MXN', AR: 'ARS', CL: 'CLP', CO: 'COP', PE: 'PEN',
    CH: 'CHF', SE: 'SEK', NO: 'NOK', DK: 'DKK', PL: 'PLN', CZ: 'CZK', HU: 'HUF', RO: 'RON', BG: 'BGN', RU: 'RUB', UA: 'UAH',
    TR: 'TRY', IL: 'ILS', AE: 'AED', SA: 'SAR', QA: 'QAR', KW: 'KWD', BH: 'BHD', OM: 'OMR', JO: 'JOD', EG: 'EGP', ZA: 'ZAR',
    NG: 'NGN', KE: 'KES', GH: 'GHS', MA: 'MAD', TN: 'TND', DZ: 'DZD', ET: 'ETB', TZ: 'TZS', UG: 'UGX', TH: 'THB', VN: 'VND',
    ID: 'IDR', MY: 'MYR', PH: 'PHP', DE: 'EUR', FR: 'EUR', ES: 'EUR', IT: 'EUR', NL: 'EUR', AT: 'EUR', BE: 'EUR', PT: 'EUR',
    IE: 'EUR', FI: 'EUR', GR: 'EUR', SK: 'EUR', SI: 'EUR', EE: 'EUR', LV: 'EUR', LT: 'EUR', LU: 'EUR', HR: 'EUR', CY: 'EUR', MT: 'EUR',
  };
  LF.guessCurrency = function () {
    try {
      const lang = (navigator.language || 'en-US').replace('_', '-');
      const parts = lang.split('-');
      if (parts[1]) {
        const region = parts[1].toUpperCase();
        if (REGION_CURRENCY[region]) return REGION_CURRENCY[region];
      }
      const langMap = { de: 'EUR', fr: 'EUR', es: 'EUR', it: 'EUR', pt: 'EUR', nl: 'EUR', fi: 'EUR', el: 'EUR', et: 'EUR', lv: 'EUR', lt: 'EUR', sk: 'EUR', sl: 'EUR', hr: 'EUR', ca: 'EUR', ja: 'JPY', ko: 'KRW', zh: 'CNY', hi: 'INR', ru: 'RUB', uk: 'UAH', tr: 'TRY', sv: 'SEK', nb: 'NOK', no: 'NOK', da: 'DKK', pl: 'PLN', cs: 'CZK', hu: 'HUF', ro: 'RON', bg: 'BGN', th: 'THB', vi: 'VND', id: 'IDR', ms: 'MYR', he: 'ILS', ar: 'AED' };
      const hit = langMap[parts[0]];
      if (hit && LF.state.currencies.some((c) => c.code === hit)) return hit;
      return 'USD';
    } catch (e) { return 'USD'; }
  };

  LF.openSetupModal = function () {
    const s = LF.state.settings;
    const has = (code) => LF.state.currencies.some((c) => c.code === code);
    let selected = s.baseCurrency && has(s.baseCurrency) ? s.baseCurrency : 'USD';
    if (s.firstRun === true && selected === 'USD') selected = LF.guessCurrency();
    const curOpts = LF.state.currencies.slice().sort((a, b) => a.code.localeCompare(b.code)).map((c) => [c.code, c.code + ' — ' + c.name + ' (' + c.symbol + ')']);
    const body = '<div class="setup-hero"><span class="setup-ic">' + ic('wallet') + '</span>'
      + '<div><h3>Welcome to LedgerFlow</h3><p>Two quick choices and you\'re in. Everything stays on this device — no account, no bank login, no ads.</p></div></div>'
      + '<div class="field" style="margin-top:16px"><label for="setup-name">What should we call you? <span style="font-weight:500;color:var(--muted)">(optional)</span></label>'
      + '<input class="input" id="setup-name" name="name" type="text" maxlength="40" placeholder="e.g. Alex" value="' + esc(s.name || '') + '" autofocus /></div>'
      + '<div class="field" style="margin-top:12px"><label for="setup-cur">Base currency</label><select class="select" id="setup-cur" name="currency">' + LF.optionsHTML(curOpts, selected) + '</select>'
      + '<span class="field-hint">Used for budgets, goals and totals. You can change it later in Settings.</span></div>'
      + '<div class="field" style="margin-top:16px"><span class="field-label">How would you like to start?</span><div class="setup-choices">'
      + '<label class="setup-opt"><input type="radio" name="start" value="fresh" checked /><span class="so-ic">' + ic('plus') + '</span><span><b>Start fresh</b><small>Begin with an empty ledger and add your own numbers.</small></span></label>'
      + '<label class="setup-opt"><input type="radio" name="start" value="sample" /><span class="so-ic">' + ic('zap') + '</span><span><b>Explore with sample data</b><small>Load a realistic demo with charts, budgets and goals.</small></span></label>'
      + '</div></div>';
    LF.openModal(LF.headHTML('Set up LedgerFlow', 'Takes about ten seconds.') + '<form class="modal-form" data-form="setup" novalidate autocomplete="off">'
      + '<div class="modal-body">' + body + '<div class="form-error" data-form-error></div></div>'
      + '<div class="modal-foot"><button type="button" class="btn btn-plain" data-action="modal-close">Skip for now</button>'
      + '<button type="submit" class="btn btn-primary">' + ic('arrow-ur') + 'Open my dashboard</button></div></form>', {
      panelClass: 'modal-lg', label: 'Set up LedgerFlow',
      onDismiss: async function () {
        try { await LDB.setSetting('firstRun', false); } catch (e) {}
        LF.state.settings.firstRun = false;
      },
    });
  };

  forms.setup = async function (form) {
    const fd = new FormData(form);
    const name = String(fd.get('name') || '').trim().slice(0, 40);
    const currency = String(fd.get('currency') || 'USD');
    const start = fd.get('start') === 'sample' ? 'sample' : 'fresh';
    const patch = { firstRun: false, name, baseCurrency: LF.state.currencies.some((c) => c.code === currency) ? currency : 'USD' };
    try {
      await LDB.setSettings(patch);
      Object.assign(LF.state.settings, patch);
      if (start === 'sample' && typeof LF.loadSample === 'function') {
        try { await LF.loadSample(); } catch (e) { console.error(e); LF.toast('Could not load the sample data', 'error'); }
      }
      LF.closeModal();
      LF.renderCurrentView();
      if (start === 'sample') LF.toast('Sample data loaded — explore away!', 'success');
      else LF.toast('You\'re all set' + (name ? ', ' + name : '') + '!', 'success');
    } catch (err) { console.error(err); LF.showFormError('Could not save your setup. Please try again.'); }
  };
})();
