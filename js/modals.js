/* ============================================================
   LedgerFlow — modals part 1: shared helpers, alerts, accounts,
   categories, budgets
   ============================================================ */
(function () {
  'use strict';
  const LF = window.LF;
  const esc = LF.esc, ic = LF.icon, D = LF.dates;
  const actions = LF.actions = LF.actions || {};
  const forms = LF.forms = LF.forms || {};

  const ICONS = ['💵', '💳', '🏦', '💰', '🐷', '🪙', '📈', '🏧', '💼', '🎁', '🏠', '🚗', '✈️', '📱', '🛒', '🍽️', '☕', '🎬', '🎮', '💊', '📚', '👕', '⚽', '🐾', '🧾', '✨', '🎯', '🛡️', '🌍', '🏷️'];
  const COLORS = ['#0f8f6b', '#3b82f6', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#14b8a6', '#f97316', '#84cc16', '#6366f1', '#06b6d4', '#64748b', '#e11d48', '#0ea5e9', '#a855f7', '#22c55e'];
  LF.PICK_ICONS = ICONS;
  LF.PICK_COLORS = COLORS;

  const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;
  const numOr = (v, fb) => { const n = parseFloat(v); return isFinite(n) ? n : fb; };

  function options(list, selected) {
    return list.map(([v, l, disabled]) => '<option value="' + esc(v) + '"' + (String(v) === String(selected) ? ' selected' : '') + (disabled ? ' disabled' : '') + '>' + esc(l) + '</option>').join('');
  }
  LF.optionsHTML = options;

  function modalFormHTML(o) {
    return LF.headHTML(o.title, o.sub)
      + '<form class="modal-form" data-form="' + esc(o.form) + '"' + (o.id ? ' data-id="' + esc(o.id) + '"' : '') + (o.mode ? ' data-mode="' + esc(o.mode) + '"' : '') + ' novalidate autocomplete="off">'
      + '<div class="modal-body">' + (o.body || '') + '<div class="form-error" data-form-error></div></div>'
      + '<div class="modal-foot">' + (o.footLeft || '')
      + '<button type="button" class="btn btn-plain" data-action="modal-close">Cancel</button>'
      + '<button type="submit" class="btn btn-primary">' + esc(o.submit || 'Save') + '</button></div></form>';
  }
  LF.modalFormHTML = modalFormHTML;

  LF.showFormError = function (msg) {
    const layer = LF.modalStack[LF.modalStack.length - 1];
    const box = layer && layer.querySelector('[data-form-error]');
    if (!box) { if (msg) LF.toast(msg, 'error'); return; }
    box.innerHTML = msg ? '<div class="alert danger">' + ic('info') + '<span>' + esc(msg) + '</span></div>' : '';
    if (msg) { try { box.scrollIntoView({ block: 'nearest' }); } catch (e) {} }
  };
  LF.clearFormError = function () { LF.showFormError(''); };

  function pickersHTML(icon, color) {
    return '<div class="field"><span class="field-label">Icon</span><div class="icon-pick-grid" data-picker="icon">'
      + ICONS.map((i) => '<button type="button" class="icon-pick' + (i === icon ? ' active' : '') + '" data-action="pick-icon" data-value="' + esc(i) + '" aria-label="Icon ' + esc(i) + '">' + esc(i) + '</button>').join('')
      + '</div></div>'
      + '<div class="field"><span class="field-label">Color</span><div class="color-pick-row" data-picker="color">'
      + COLORS.map((c) => '<button type="button" class="color-pick' + (c === color ? ' active' : '') + '" style="background:' + c + '" data-action="pick-color" data-value="' + c + '" aria-label="Color ' + c + '"></button>').join('')
      + '</div></div>';
  }
  function previewHTML(icon, color, name) {
    return '<div class="picker-preview"><span class="pick-preview-tile" data-preview style="background:' + LF.hexA(color, .16) + ';color:' + color + '">' + esc(icon) + '</span>'
      + '<span><b data-preview-name>' + esc(name || 'Preview') + '</b><small>Pick an icon and a color — this is how it shows in lists and charts.</small></span></div>';
  }
  function syncPreview(form) {
    const pv = form.querySelector('[data-preview]');
    if (!pv) return;
    const icon = form.querySelector('input[name="icon"]').value;
    const color = form.querySelector('input[name="color"]').value;
    pv.textContent = icon;
    pv.style.background = LF.hexA(color, .16);
    pv.style.color = color;
  }

  actions['pick-icon'] = function (el) {
    const form = el.closest('form'); const grid = el.closest('[data-picker]');
    if (!form || !grid) return;
    grid.querySelectorAll('.icon-pick').forEach((b) => b.classList.toggle('active', b === el));
    form.querySelector('input[name="icon"]').value = el.dataset.value;
    syncPreview(form);
  };
  actions['pick-color'] = function (el) {
    const form = el.closest('form'); const grid = el.closest('[data-picker]');
    if (!form || !grid) return;
    grid.querySelectorAll('.color-pick').forEach((b) => b.classList.toggle('active', b === el));
    form.querySelector('input[name="color"]').value = el.dataset.value;
    syncPreview(form);
  };

  /* ---------- Alerts ---------- */
  LF.alert = function (o) {
    const opt = o || {};
    const html = LF.headHTML(opt.title || 'Heads up')
      + '<div class="modal-body"><div class="confirm-ic ' + (opt.tone || 'brand') + '">' + ic(opt.icon || 'info') + '</div>'
      + '<p class="modal-text">' + (opt.message || '') + '</p></div>'
      + '<div class="modal-foot"><button type="button" class="btn btn-primary" data-action="modal-close">' + esc(opt.confirmLabel || 'Got it') + '</button></div>';
    return LF.openModal(html, { panelClass: 'modal-sm', label: opt.title || 'Alert' });
  };

  /* ============ Accounts ============ */
  LF.openAccountModal = function (id) {
    const acc = id ? LF.account(id) : null;
    const editing = !!acc;
    const curCode = acc ? acc.currency : LF.baseCode();
    const used = editing ? LF.accountTxCount(acc.id) : 0;
    const recUsed = editing ? LF.state.recurring.some((r) => r.accountId === acc.id || r.toAccountId === acc.id) : false;
    const lockCur = editing && (used > 0 || recUsed);
    const curOpts = LF.state.currencies.slice().sort((a, b) => a.code.localeCompare(b.code))
      .map((c) => [c.code, c.code + ' — ' + c.name + ' (' + c.symbol + ')']);
    const body = '<div class="form-grid">'
      + '<div class="field span-2"><label for="fa-name">Account name</label><input class="input" id="fa-name" name="name" type="text" maxlength="40" placeholder="e.g. Main bank, Cash wallet" value="' + esc(acc ? acc.name : '') + '" autofocus /></div>'
      + '<div class="field"><label for="fa-cur">Currency</label><select class="select" id="fa-cur" name="currency"' + (lockCur ? ' disabled' : '') + '>' + options(curOpts, curCode) + '</select>'
      + (lockCur ? '<input type="hidden" name="currency" value="' + esc(curCode) + '" /><span class="field-hint">Locked — this account already has activity.</span>' : '<span class="field-hint">Balances are kept in this currency.</span>') + '</div>'
      + '<div class="field"><label for="fa-open">Opening balance</label><input class="input" id="fa-open" name="openingBalance" type="number" step="0.01" inputmode="decimal" placeholder="0.00" value="' + esc(acc ? acc.openingBalance : 0) + '" /><span class="field-hint">What it holds today, before LedgerFlow entries.</span></div>'
      + '</div>'
      + '<div class="field-gap" style="margin-top:16px">' + previewHTML(acc ? acc.icon : '💳', acc ? acc.color : '#0f8f6b', acc ? acc.name : 'New account') + pickersHTML(acc ? acc.icon : '💳', acc ? acc.color : '#0f8f6b') + '</div>'
      + '<input type="hidden" name="icon" value="' + esc(acc ? acc.icon : '💳') + '" />'
      + '<input type="hidden" name="color" value="' + esc(acc ? acc.color : '#0f8f6b') + '" />';
    LF.openModal(modalFormHTML({
      title: editing ? 'Edit account' : 'New account',
      sub: editing ? 'Update the name, icon or starting balance.' : 'Wallets, cards, bank accounts — keep them separate for clearer totals.',
      form: 'account', id: editing ? acc.id : '', body, submit: editing ? 'Save changes' : 'Add account',
    }), { panelClass: 'modal-lg', label: editing ? 'Edit account' : 'New account' });
  };

  forms.account = async function (form) {
    const id = form.dataset.id || null;
    const existing = id ? LF.account(id) : null;
    const fd = new FormData(form);
    const name = String(fd.get('name') || '').trim().slice(0, 40);
    if (!name) { LF.showFormError('Give this account a name.'); return; }
    const currency = String(fd.get('currency') || '');
    if (!LF.state.currencies.some((c) => c.code === currency)) { LF.showFormError('Pick a valid currency.'); return; }
    if (LF.state.accounts.some((a) => a.id !== (existing && existing.id) && a.name.trim().toLowerCase() === name.toLowerCase())) {
      LF.showFormError('You already have an account called "' + name + '".'); return;
    }
    const openingBalance = round2(numOr(fd.get('openingBalance'), 0));
    const acc = {
      id: existing ? existing.id : LF.uid('acc'), name, currency, openingBalance,
      icon: String(fd.get('icon') || '💳'), color: String(fd.get('color') || '#0f8f6b'),
      createdAt: existing && existing.createdAt ? existing.createdAt : Date.now(),
    };
    try {
      await LDB.put('accounts', acc);
      if (existing) LF.state.accounts = LF.state.accounts.map((a) => (a.id === acc.id ? acc : a));
      else LF.state.accounts.push(acc);
      LF.closeModal();
      LF.renderCurrentView();
      LF.toast(existing ? 'Account updated' : 'Account added', 'success');
    } catch (err) { console.error(err); LF.showFormError('Could not save the account. Please try again.'); }
  };

  actions['open-account-add'] = function () { LF.openAccountModal(); };
  actions['open-account-edit'] = function (el) { LF.openAccountModal(el.dataset.id); };
  actions['delete-account'] = function (el) {
    const acc = LF.account(el.dataset.id);
    if (!acc) return;
    if (LF.state.accounts.length <= 1) {
      LF.alert({ title: 'Keep at least one account', icon: 'wallet', message: 'LedgerFlow needs at least one account to record transactions. Add another account first, then delete this one.' });
      return;
    }
    const used = LF.accountTxCount(acc.id);
    const recUsed = LF.state.recurring.filter((r) => r.accountId === acc.id || r.toAccountId === acc.id).length;
    if (used > 0 || recUsed > 0) {
      const bits = [];
      if (used > 0) bits.push(used + ' transaction' + (used === 1 ? '' : 's'));
      if (recUsed > 0) bits.push(recUsed + ' recurring entr' + (recUsed === 1 ? 'y' : 'ies'));
      LF.alert({ title: 'Account is in use', icon: 'wallet', message: '<b>' + esc(acc.name) + '</b> is linked to ' + bits.join(' and ') + '. Delete or move those first, then you can remove the account.' });
      return;
    }
    LF.confirm({
      title: 'Delete account?', danger: true, icon: 'trash', confirmLabel: 'Delete account',
      message: '<b>' + esc(acc.name) + '</b> will be removed. It has no transactions, so nothing else changes.',
      onConfirm: async () => {
        await LDB.del('accounts', acc.id);
        LF.state.accounts = LF.state.accounts.filter((a) => a.id !== acc.id);
        LF.renderCurrentView();
        LF.toast('Account deleted', 'success');
      },
    });
  };

  /* ============ Categories ============ */
  LF.openCategoryModal = function (id, typeHint) {
    const cat = id ? LF.category(id) : null;
    const editing = !!cat;
    const type = cat ? cat.type : (typeHint === 'income' ? 'income' : 'expense');
    const n = LF.state.categories.filter((c) => c.type === type).length;
    const defIcon = type === 'income' ? '💰' : '🏷️';
    const defColor = COLORS[(n + 3) % COLORS.length];
    const icon = cat ? cat.icon : defIcon;
    const color = cat ? cat.color : defColor;
    const body = '<div class="form-grid">'
      + '<div class="field"><label for="fc-name">Category name</label><input class="input" id="fc-name" name="name" type="text" maxlength="32" placeholder="e.g. Coffee, Rent, Bonus" value="' + esc(cat ? cat.name : '') + '" autofocus /></div>'
      + '<div class="field"><label for="fc-type">Type</label><select class="select" id="fc-type" name="type"' + (editing ? ' disabled' : '') + '>' + options([['expense', 'Expense'], ['income', 'Income']], type) + '</select>'
      + (editing ? '<input type="hidden" name="type" value="' + esc(type) + '" /><span class="field-hint">Type is fixed once created.</span>' : '<span class="field-hint">Expenses subtract, income adds.</span>') + '</div>'
      + '</div>'
      + '<div class="field-gap" style="margin-top:16px">' + previewHTML(icon, color, cat ? cat.name : 'New category') + pickersHTML(icon, color) + '</div>'
      + '<input type="hidden" name="icon" value="' + esc(icon) + '" />'
      + '<input type="hidden" name="color" value="' + esc(color) + '" />';
    LF.openModal(modalFormHTML({
      title: editing ? 'Edit category' : 'New category',
      sub: editing ? 'Rename it or give it a fresh look.' : 'Create a category that matches how you think about your money.',
      form: 'category', id: editing ? cat.id : '', body, submit: editing ? 'Save changes' : 'Add category',
    }), { panelClass: 'modal-lg', label: editing ? 'Edit category' : 'New category' });
  };

  forms.category = async function (form) {
    const id = form.dataset.id || null;
    const existing = id ? LF.category(id) : null;
    const fd = new FormData(form);
    const name = String(fd.get('name') || '').trim().slice(0, 32);
    const type = existing ? existing.type : (String(fd.get('type') || 'expense') === 'income' ? 'income' : 'expense');
    if (!name) { LF.showFormError('Give this category a name.'); return; }
    if (LF.state.categories.some((c) => c.type === type && c.id !== (existing && existing.id) && c.name.trim().toLowerCase() === name.toLowerCase())) {
      LF.showFormError('You already have a ' + type + ' category called "' + name + '".'); return;
    }
    const cat = {
      id: existing ? existing.id : LF.uid('cat'), name, type,
      icon: String(fd.get('icon') || '🏷️'), color: String(fd.get('color') || '#0f8f6b'),
      createdAt: existing && existing.createdAt ? existing.createdAt : Date.now(),
    };
    try {
      await LDB.put('categories', cat);
      if (existing) LF.state.categories = LF.state.categories.map((c) => (c.id === cat.id ? cat : c));
      else LF.state.categories.push(cat);
      if (!existing) LF.ui.catTab = type;
      LF.closeModal();
      LF.renderCurrentView();
      LF.toast(existing ? 'Category updated' : 'Category added', 'success');
    } catch (err) { console.error(err); LF.showFormError('Could not save the category. Please try again.'); }
  };

  actions['open-category-add'] = function (el) { LF.openCategoryModal(null, el.dataset.type || LF.ui.catTab || 'expense'); };
  actions['open-category-edit'] = function (el) { LF.openCategoryModal(el.dataset.id); };
  actions['set-cat-tab'] = function (el) { LF.ui.catTab = el.dataset.tab === 'income' ? 'income' : 'expense'; LF.renderCurrentView(); };
  actions['delete-category'] = function (el) {
    const cat = LF.category(el.dataset.id);
    if (!cat) return;
    const used = LF.state.transactions.filter((t) => t.categoryId === cat.id).length;
    const recUsed = LF.state.recurring.filter((r) => r.categoryId === cat.id).length;
    const budgetUsed = LF.state.budgets.filter((b) => b.kind === 'category' && b.categoryId === cat.id).length;
    let msg = '<b>' + esc(cat.icon + ' ' + cat.name) + '</b> will be removed.';
    if (used > 0) msg += ' Its ' + used + ' transaction' + (used === 1 ? '' : 's') + ' stay in your history and will appear as Uncategorized.';
    if (recUsed > 0) msg += ' ' + recUsed + ' recurring entr' + (recUsed === 1 ? 'y' : 'ies') + ' will also show as Uncategorized.';
    if (budgetUsed > 0) msg += ' The category budget attached to it will be deleted too.';
    LF.confirm({
      title: 'Delete category?', danger: true, icon: 'trash', confirmLabel: 'Delete category', message: msg,
      onConfirm: async () => {
        await LDB.del('categories', cat.id);
        LF.state.categories = LF.state.categories.filter((c) => c.id !== cat.id);
        const doomed = LF.state.budgets.filter((b) => b.kind === 'category' && b.categoryId === cat.id);
        for (const b of doomed) await LDB.del('budgets', b.id);
        LF.state.budgets = LF.state.budgets.filter((b) => !doomed.some((d) => d.id === b.id));
        if (LF.tx && LF.tx.categoryId === cat.id) LF.tx.categoryId = null;
        LF.renderCurrentView();
        LF.toast('Category deleted', 'success');
      },
    });
  };

  /* ============ Budgets ============ */
  LF.openBudgetModal = function (opts) {
    const o = opts || {};
    const existing = o.id ? LF.state.budgets.find((b) => b.id === o.id) : null;
    const editing = !!existing;
    const kind = existing ? existing.kind : (o.kind === 'category' ? 'category' : 'overall');
    const period = existing ? existing.period : 'month';
    const expenseCats = LF.state.categories.filter((c) => c.type === 'expense').sort((a, b) => a.name.localeCompare(b.name));
    const taken = (catId) => LF.state.budgets.some((b) => b.kind === 'category' && b.categoryId === catId && (!existing || b.id !== existing.id));
    let selectedCat = existing ? existing.categoryId : '';
    if (!selectedCat) {
      const firstFree = expenseCats.find((c) => !taken(c.id));
      selectedCat = firstFree ? firstFree.id : (expenseCats[0] ? expenseCats[0].id : '');
    }
    const catOpts = expenseCats.map((c) => [c.id, c.icon + '  ' + c.name + (taken(c.id) && c.id !== selectedCat ? '  (already budgeted)' : ''), taken(c.id) && c.id !== selectedCat]);
    const base = LF.cur(LF.baseCode());
    const body = '<div class="form-grid">'
      + '<div class="field"><label for="fb-kind">Applies to</label><select class="select" id="fb-kind" name="kind" data-change="budget-kind">' + options([['overall', 'All spending (overall)'], ['category', 'One category']], kind) + '</select></div>'
      + '<div class="field"><label for="fb-period">Resets</label><select class="select" id="fb-period" name="period">' + options([['month', 'Every month'], ['week', 'Every week']], period) + '</select></div>'
      + '<div class="field span-2" id="fb-cat-field"' + (kind === 'category' ? '' : ' hidden') + '><label for="fb-cat">Category</label>'
      + (expenseCats.length
        ? '<select class="select" id="fb-cat" name="categoryId">' + options(catOpts, selectedCat) + '</select><span class="field-hint">Each category can have one budget.</span>'
        : '<div class="alert warn">' + ic('grid') + '<span>You have no expense categories yet. Create one first, then set a budget for it.</span></div>')
      + '</div>'
      + '<div class="field span-2"><label for="fb-amount">Limit</label><input class="input" id="fb-amount" name="amount" type="number" min="0" step="0.01" inputmode="decimal" placeholder="0.00" value="' + esc(existing ? existing.amount : '') + '" autofocus />'
      + '<span class="field-hint">In ' + esc(base.code) + ' (' + esc(base.symbol) + '), your base currency. Limits follow your ' + (period === 'week' ? 'weekly' : 'monthly') + ' cycle from Settings.</span></div>'
      + '</div>'
      + '<div class="alert brand" style="margin-top:14px">' + ic('gauge') + '<span>' + (kind === 'overall'
        ? 'An overall budget tracks every expense in the period and tells you what is safe to spend per day.'
        : 'A category budget tracks only expenses filed under that category.') + '</span></div>';
    LF.openModal(modalFormHTML({
      title: editing ? 'Edit budget' : 'New budget',
      sub: editing ? 'Adjust the limit, cycle or what it tracks.' : 'Set a limit and LedgerFlow keeps score for you.',
      form: 'budget', id: editing ? existing.id : '', body, submit: editing ? 'Save changes' : 'Create budget',
    }), { panelClass: 'modal-lg', label: editing ? 'Edit budget' : 'New budget' });
  };

  actions['budget-kind'] = function (el) {
    const field = document.getElementById('fb-cat-field');
    if (field) field.hidden = el.value !== 'category';
  };

  actions['open-budget-add'] = function (el) { LF.openBudgetModal({ kind: el.dataset.kind }); };
  actions['edit-budget'] = function (el) { LF.openBudgetModal({ id: el.dataset.id }); };

  forms.budget = async function (form) {
    const id = form.dataset.id || null;
    const existing = id ? LF.state.budgets.find((b) => b.id === id) : null;
    const fd = new FormData(form);
    const kind = String(fd.get('kind') || 'overall') === 'category' ? 'category' : 'overall';
    const period = String(fd.get('period') || 'month') === 'week' ? 'week' : 'month';
    const amount = round2(numOr(fd.get('amount'), 0));
    if (!(amount > 0)) { LF.showFormError('Enter a budget limit greater than zero.'); return; }
    let categoryId = null;
    if (kind === 'category') {
      categoryId = String(fd.get('categoryId') || '');
      const cat = LF.category(categoryId);
      if (!cat || cat.type !== 'expense') { LF.showFormError('Pick an expense category for this budget.'); return; }
      if (LF.state.budgets.some((b) => b.id !== (existing && existing.id) && b.kind === 'category' && b.categoryId === categoryId)) {
        LF.showFormError(cat.name + ' already has a budget. Edit that one instead.'); return;
      }
    } else if (LF.state.budgets.some((b) => b.id !== (existing && existing.id) && b.kind === 'overall' && b.period === period)) {
      LF.showFormError('You already have a ' + period + 'ly overall budget. Edit that one instead.'); return;
    }
    const budget = {
      id: existing ? existing.id : LF.uid('b'), kind, categoryId, amount, period,
      createdAt: existing && existing.createdAt ? existing.createdAt : Date.now(),
    };
    try {
      await LDB.put('budgets', budget);
      if (existing) LF.state.budgets = LF.state.budgets.map((b) => (b.id === budget.id ? budget : b));
      else LF.state.budgets.push(budget);
      LF.closeModal();
      LF.renderCurrentView();
      LF.toast(existing ? 'Budget updated' : 'Budget created', 'success');
    } catch (err) { console.error(err); LF.showFormError('Could not save the budget. Please try again.'); }
  };

  actions['delete-budget'] = function (el) {
    const b = LF.state.budgets.find((x) => x.id === el.dataset.id);
    if (!b) return;
    let title = (b.period === 'week' ? 'Weekly' : 'Monthly') + ' budget';
    if (b.kind === 'category') { const c = LF.category(b.categoryId); title = (c ? c.name : 'Category') + ' budget'; }
    LF.confirm({
      title: 'Delete budget?', danger: true, icon: 'trash', confirmLabel: 'Delete budget',
      message: 'Your <b>' + esc(title) + '</b> limit will be removed. Transactions are not affected.',
      onConfirm: async () => {
        await LDB.del('budgets', b.id);
        LF.state.budgets = LF.state.budgets.filter((x) => x.id !== b.id);
        LF.renderCurrentView();
        LF.toast('Budget deleted', 'success');
      },
    });
  };
})();
