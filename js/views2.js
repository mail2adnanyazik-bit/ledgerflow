/* ============================================================
   LedgerFlow — views (part 2): budgets, goals, recurring, settings
   ============================================================ */
(function () {
  'use strict';
  const LF = window.LF;
  const esc = LF.esc, ic = LF.icon;
  const views = LF.views = LF.views || {};
  const D = LF.dates;

  /* ============ Budgets ============ */
  function budgetCard(b) {
    const info = LF.budgetInfo(b);
    const pct = info.pct;
    const status = LF.statusFor(pct);
    const isCat = b.kind === 'category';
    const cat = isCat ? LF.category(b.categoryId) : null;
    const color = cat ? cat.color : null;
    const iconHtml = isCat
      ? '<span class="bc-ic" style="background:' + LF.hexA(color || '#64748b', .15) + '">' + esc(cat ? cat.icon : '🧾') + '</span>'
      : '<span class="bc-ic" style="background:var(--brand-soft);color:var(--brand-2)">' + ic('gauge') + '</span>';
    const title = isCat ? (cat ? cat.name : 'Deleted category') : ((b.period === 'week' ? 'Weekly' : 'Monthly') + ' budget');
    const txCount = LF.state.transactions.filter((tx) => tx.type === 'expense' && LF.inRange(tx.date, info.range) && (!isCat || tx.categoryId === b.categoryId)).length;
    const barCls = status === 'over' ? 'over' : status === 'warn' ? 'warn' : '';
    const leftHtml = info.over
      ? LF.money(Math.abs(info.remaining)) + ' <small>over budget</small>'
      : LF.money(info.remaining) + ' <small>left of ' + LF.money(info.amount) + '</small>';
    const metaLeft = info.over
      ? 'Spent ' + LF.money(info.spent) + ' · over the limit'
      : (info.daysLeft > 0
        ? '≈ <b>' + LF.money(Math.max(0, info.daily)) + '</b> per day · ' + info.daysLeft + ' day' + (info.daysLeft === 1 ? '' : 's') + ' left'
        : 'This period ends today');
    return '<div class="card budget-card-full">'
      + '<div class="bc-head">' + iconHtml
      + '<div class="bc-title"><h3>' + esc(title) + '</h3><p>' + esc(info.label) + ' · ' + (b.period === 'week' ? 'resets weekly' : 'resets monthly') + '</p></div>'
      + '<div class="bc-menu"><button type="button" class="icon-btn sm" data-action="edit-budget" data-id="' + esc(b.id) + '" aria-label="Edit budget">' + ic('edit') + '</button>'
      + '<button type="button" class="icon-btn sm danger" data-action="delete-budget" data-id="' + esc(b.id) + '" aria-label="Delete budget">' + ic('trash') + '</button></div></div>'
      + '<div class="bc-main">' + LF.ringHTML(pct, { width: 104, strokeWidth: 9, warnAt: .85, center: '<strong>' + Math.round(pct * 100) + '%</strong><span>used</span>' })
      + '<div class="bc-info"><div class="bc-left num' + (info.over ? ' over' : '') + '">' + leftHtml + '</div>'
      + '<div class="bc-sub">Spent ' + LF.money(info.spent) + ' of ' + LF.money(info.amount) + '</div>'
      + '<div class="budget-bar"><i class="' + barCls + '" style="width:' + Math.min(100, Math.round(pct * 100)) + '%"></i></div></div></div>'
      + '<div class="bc-meta"><span>' + metaLeft + '</span><span>' + txCount + ' transaction' + (txCount === 1 ? '' : 's') + '</span></div>'
      + '</div>';
  }
  LF.budgetCardHTML = budgetCard;

  views.budgets = function () {
    const st = LF.state;
    const overall = st.budgets.filter((b) => b.kind === 'overall').sort((a, b) => (a.period === 'month' ? -1 : 1));
    const cats = st.budgets.filter((b) => b.kind === 'category').sort((a, b) => LF.budgetInfo(b).pct - LF.budgetInfo(a).pct);
    const addBtns = st.budgets.length
      ? '<button type="button" class="btn btn-ghost btn-sm" data-action="open-budget-add" data-kind="overall">' + ic('plus') + 'Overall budget</button>'
        + '<button type="button" class="btn btn-primary btn-sm" data-action="open-budget-add" data-kind="category">' + ic('plus') + 'Category budget</button>'
      : '<button type="button" class="btn btn-primary btn-sm" data-action="open-budget-add" data-kind="overall">' + ic('plus') + 'Add budget</button>';
    let html = '<div class="page-head"><div><h2>Budgets</h2><p>Set an overall limit for each month or week, and optional caps for individual categories. Cycles follow your first-day-of-month setting.</p></div>'
      + '<div class="page-actions">' + addBtns + '</div></div>';
    if (!st.budgets.length) {
      html += '<div class="card card-pad" style="margin-bottom:16px">' + LF.emptyState('gauge', 'No budgets yet', 'Start with an overall monthly budget. LedgerFlow shows what is left and what is safe to spend each day.',
        '<button type="button" class="btn btn-primary btn-sm" data-action="open-budget-add" data-kind="overall">' + ic('plus') + 'Create a monthly budget</button>') + '</div>';
      return html;
    }
    html += '<h3 class="sec-title">Overall</h3>';
    if (overall.length) html += '<div class="budget-cards" style="margin-bottom:22px">' + overall.map(budgetCard).join('') + '</div>';
    else html += '<div class="card card-pad" style="margin-bottom:22px">' + LF.emptyState('gauge', 'No overall budget', 'Add a monthly or weekly limit for all spending.',
      '<button type="button" class="btn btn-soft btn-sm" data-action="open-budget-add" data-kind="overall">' + ic('plus') + 'Add overall budget</button>') + '</div>';
    html += '<div class="budget-flex"><h3 class="sec-title" style="margin:0">Category budgets</h3>'
      + '<button type="button" class="btn btn-ghost btn-sm" data-action="open-budget-add" data-kind="category">' + ic('plus') + 'Add category budget</button></div>';
    if (cats.length) html += '<div class="budget-cards">' + cats.map(budgetCard).join('') + '</div>';
    else html += '<div class="card card-pad">' + LF.emptyState('grid', 'No category caps', 'Limit spending on things like Food & Dining or Entertainment to keep them in check.',
      '<button type="button" class="btn btn-soft btn-sm" data-action="open-budget-add" data-kind="category">' + ic('plus') + 'Add category budget</button>') + '</div>';
    return html;
  };

  /* ============ Goals ============ */
  views.goals = function () {
    const st = LF.state;
    const goals = st.goals.slice().sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    const totalSaved = goals.reduce((s, g) => s + (Number(g.saved) || 0), 0);
    const totalTarget = goals.reduce((s, g) => s + (Number(g.target) || 0), 0);
    const doneCount = goals.filter((g) => (Number(g.saved) || 0) >= (Number(g.target) || 0) && Number(g.target) > 0).length;
    let html = '<div class="page-head"><div><h2>Savings goals</h2><p>Put money aside for the things you are looking forward to. Add what you save as you go, and withdraw if plans change.</p></div>'
      + '<div class="page-actions"><button type="button" class="btn btn-primary btn-sm" data-action="open-goal-add">' + ic('plus') + 'New goal</button></div></div>';
    if (!goals.length) {
      html += '<div class="card card-pad">' + LF.emptyState('target', 'What are you saving for?', 'A trip, a new laptop, an emergency fund — create a goal and watch your progress fill up.',
        '<button type="button" class="btn btn-primary btn-sm" data-action="open-goal-add">' + ic('plus') + 'Create your first goal</button>') + '</div>';
      return html;
    }
    const overallPct = totalTarget > 0 ? Math.min(1, totalSaved / totalTarget) : 0;
    html += '<div class="card goal-summary"><div><h3>Total saved toward goals</h3><div class="gs-big num">' + LF.money(totalSaved) + ' <small>of ' + LF.money(totalTarget) + '</small></div></div>'
      + '<div class="gs-bar-wrap"><div class="budget-bar"><i style="width:' + Math.round(overallPct * 100) + '%"></i></div>'
      + '<div class="gs-meta"><span>' + goals.length + ' goal' + (goals.length === 1 ? '' : 's') + (doneCount ? ' · ' + doneCount + ' completed' : '') + '</span><span>' + Math.round(overallPct * 100) + '% funded</span></div></div></div>';
    html += '<div class="goal-grid">' + goals.map((g) => {
      const saved = Number(g.saved) || 0, target = Math.max(0, Number(g.target) || 0);
      const pct = target > 0 ? Math.min(1, saved / target) : 0;
      const done = target > 0 && saved >= target;
      let due = 'No deadline';
      if (g.targetDate) {
        const days = D.dayDiff(g.targetDate, D.todayStr());
        if (done) due = 'Reached · ' + D.fmtDate(g.targetDate, { year: true });
        else if (days < 0) due = 'Target date passed · ' + D.fmtDate(g.targetDate, { year: true });
        else if (days === 0) due = 'Due today · ' + D.fmtDate(g.targetDate, { year: true });
        else due = days + ' day' + (days === 1 ? '' : 's') + ' left · ' + D.fmtDate(g.targetDate, { year: true });
      }
      return '<div class="card goal-card' + (done ? ' done' : '') + '">'
        + '<div class="goal-top"><span class="goal-ic" style="background:' + LF.hexA(g.color, .15) + '">' + esc(g.icon || '🎯') + '</span>'
        + '<div class="goal-name"><h3>' + esc(g.name) + '</h3><div class="goal-due">' + ic('calendar') + esc(due) + '</div></div>'
        + '<div class="goal-menu"><button type="button" class="icon-btn sm" data-action="open-goal-edit" data-id="' + esc(g.id) + '" aria-label="Edit goal">' + ic('edit') + '</button>'
        + '<button type="button" class="icon-btn sm danger" data-action="delete-goal" data-id="' + esc(g.id) + '" aria-label="Delete goal">' + ic('trash') + '</button></div></div>'
        + '<div class="goal-amounts"><span class="goal-saved num">' + LF.money(saved) + '</span><span class="goal-target">of ' + LF.money(target) + '</span></div>'
        + '<div class="budget-bar"><i style="width:' + Math.round(pct * 100) + '%;background:' + esc(g.color || 'var(--brand)') + '"></i></div>'
        + '<div class="goal-foot"><span class="badge ' + (done ? 'brand' : '') + '">' + (done ? 'Goal reached' : Math.round(pct * 100) + '% funded') + '</span>'
        + '<div class="goal-actions"><button type="button" class="btn btn-soft btn-sm" data-action="goal-add-money" data-id="' + esc(g.id) + '">' + ic('plus') + 'Add money</button>'
        + '<button type="button" class="btn btn-plain btn-sm" data-action="goal-withdraw" data-id="' + esc(g.id) + '">Withdraw</button></div></div></div>';
    }).join('') + '</div>';
    return html;
  };

  /* ============ Recurring ============ */
  function recCard(rec) {
    const acc = LF.account(rec.accountId);
    const to = LF.account(rec.toAccountId);
    const cur = acc ? acc.currency : LF.baseCode();
    const cat = rec.type === 'transfer' ? null : LF.catOrFallback(rec.categoryId, rec.type);
    const bg = rec.type === 'transfer' ? LF.hexA('#3f6fc4', .14) : LF.hexA(cat.color, .15);
    const icon = rec.type === 'transfer' ? '⇄' : cat.icon;
    const title = rec.type === 'transfer' ? 'Transfer' : cat.name;
    const sign = rec.type === 'income' ? '+' : rec.type === 'expense' ? '\u2212' : '';
    const amtCls = rec.type === 'income' ? ' pos' : '';
    const days = rec.nextDate ? D.dayDiff(rec.nextDate, D.todayStr()) : 0;
    const when = rec.paused ? 'Paused' : (days <= 0 ? 'Due now' : days === 1 ? 'Tomorrow' : 'In ' + days + ' days');
    const sub = LF.labelRecurring(rec) + ' · ' + (acc ? acc.name : 'Unknown account') + (to ? ' → ' + to.name : '') + (rec.note ? ' · ' + rec.note : '');
    return '<div class="card rec-card' + (rec.paused ? ' paused' : '') + '">'
      + '<span class="rec-ic" style="background:' + bg + '">' + esc(icon) + '</span>'
      + '<div class="rec-main"><div class="rec-title">' + esc(title)
      + ' <span class="badge brand">' + ic('repeat') + esc(LF.labelRecurring(rec)) + '</span>'
      + (rec.paused ? '<span class="badge warn">Paused</span>' : '')
      + '</div><div class="rec-sub">' + esc(sub) + '</div></div>'
      + '<div class="rec-side"><div class="rec-amt' + amtCls + '">' + sign + LF.fmtMoney(Math.abs(Number(rec.amount) || 0), cur) + '</div>'
      + '<div class="rec-next">' + (rec.nextDate ? esc(when + ' · ' + D.fmtDate(rec.nextDate, { year: true })) : 'No next date') + '</div></div>'
      + '<div class="rec-actions">'
      + '<button type="button" class="icon-btn sm" data-action="toggle-recurring" data-id="' + esc(rec.id) + '" aria-label="' + (rec.paused ? 'Resume' : 'Pause') + ' recurring entry" title="' + (rec.paused ? 'Resume' : 'Pause') + '">' + ic(rec.paused ? 'play' : 'pause') + '</button>'
      + '<button type="button" class="icon-btn sm" data-action="open-recurring-edit" data-id="' + esc(rec.id) + '" aria-label="Edit recurring entry" title="Edit">' + ic('edit') + '</button>'
      + '<button type="button" class="icon-btn sm danger" data-action="delete-recurring" data-id="' + esc(rec.id) + '" aria-label="Delete recurring entry" title="Delete">' + ic('trash') + '</button>'
      + '</div></div>';
  }

  views.recurring = function () {
    const recs = LF.state.recurring.slice().sort((a, b) => String(a.nextDate || '').localeCompare(String(b.nextDate || '')));
    const active = recs.filter((r) => !r.paused);
    const paused = recs.filter((r) => r.paused);
    let html = '<div class="page-head"><div><h2>Recurring transactions</h2><p>Salary, rent, subscriptions — set them once and LedgerFlow posts them on schedule, even when you have not opened the app for a while.</p></div>'
      + '<div class="page-actions"><button type="button" class="btn btn-primary btn-sm" data-action="open-recurring-new">' + ic('plus') + 'New recurring</button></div></div>'
      + '<div class="rec-explain">' + ic('info') + '<div>Recurring entries are created from a template. You can also choose a repeat schedule when adding any transaction — the first one is recorded right away and the rest follow automatically.</div></div>';
    if (!recs.length) {
      html += '<div class="card card-pad">' + LF.emptyState('repeat', 'Nothing on autopilot yet', 'Add recurring bills, subscriptions or salary so they never get forgotten.',
        '<button type="button" class="btn btn-primary btn-sm" data-action="open-recurring-new">' + ic('plus') + 'Create recurring entry</button>') + '</div>';
      return html;
    }
    if (active.length) html += '<h3 class="sec-title">Active · ' + active.length + '</h3><div class="rec-list" style="margin-bottom:20px">' + active.map(recCard).join('') + '</div>';
    if (paused.length) html += '<h3 class="sec-title">Paused · ' + paused.length + '</h3><div class="rec-list">' + paused.map(recCard).join('') + '</div>';
    return html;
  };

  /* ============ Settings ============ */
  views.settings = function () {
    const st = LF.state, s = st.settings;
    const base = LF.baseCode();
    const hasPin = window.LFAuth && window.LFAuth.hasPin();
    const auth = window.LFAuth;
    const autoLock = auth ? auth.getAutoLock() : (s.autoLock || '5');
    const theme = s.theme || 'system';
    const curList = st.currencies.slice().sort((a, b) => a.code.localeCompare(b.code));
    const weekDays = [['0', 'Sunday'], ['1', 'Monday'], ['2', 'Tuesday'], ['3', 'Wednesday'], ['4', 'Thursday'], ['5', 'Friday'], ['6', 'Saturday']];
    const lockOpts = [['immediate', 'Immediately when I leave'], ['1', 'After 1 minute'], ['5', 'After 5 minutes'], ['15', 'After 15 minutes'], ['never', 'Only when I lock manually']];

    const themeOpt = (v, label, icon) => '<button type="button" class="theme-opt' + (theme === v ? ' active' : '') + '" data-action="set-theme" data-theme="' + v + '">' + ic(icon) + label + '</button>';

    let html = '<div class="settings-wrap">';

    /* Profile & region */
    html += '<section class="card set-card"><div class="set-head"><span class="set-ic">' + ic('settings') + '</span><div><h3>Profile &amp; region</h3><p>How LedgerFlow greets you and how periods are calculated.</p></div></div><div class="set-rows">'
      + '<div class="set-row"><div class="set-row-info"><div class="set-row-title">Your name</div><div class="set-row-desc">Used for the greeting on your dashboard. Leave empty to skip it.</div></div>'
      + '<div class="set-row-ctrl"><input class="input sm" type="text" maxlength="40" placeholder="e.g. Alex" value="' + esc(s.name || '') + '" data-change="save-name" aria-label="Your name" /></div></div>'
      + '<div class="set-row"><div class="set-row-info"><div class="set-row-title">Base currency</div><div class="set-row-desc">Totals, budgets and goals are shown in this currency. Existing amounts convert using your saved rates.</div></div>'
      + '<div class="set-row-ctrl"><select class="select" data-change="set-base" aria-label="Base currency">'
      + curList.map((c) => '<option value="' + esc(c.code) + '"' + (c.code === base ? ' selected' : '') + '>' + esc(c.code + ' — ' + c.name + ' (' + c.symbol + ')') + '</option>').join('')
      + '</select></div></div>'
      + '<div class="set-row"><div class="set-row-info"><div class="set-row-title">First day of week</div><div class="set-row-desc">Weekly periods and budgets start on this day.</div></div>'
      + '<div class="set-row-ctrl"><select class="select" data-change="set-week-start" aria-label="First day of week">'
      + weekDays.map(([v, l]) => '<option value="' + v + '"' + (Number(s.firstDayOfWeek) === Number(v) ? ' selected' : '') + '>' + l + '</option>').join('')
      + '</select></div></div>'
      + '<div class="set-row"><div class="set-row-info"><div class="set-row-title">First day of month</div><div class="set-row-desc">Monthly periods and budgets follow your payday cycle (1st–28th).</div></div>'
      + '<div class="set-row-ctrl"><select class="select" data-change="set-month-start" aria-label="First day of month">'
      + Array.from({ length: 28 }, (_, i) => i + 1).map((d) => '<option value="' + d + '"' + (Number(s.firstDayOfMonth) === d ? ' selected' : '') + '>' + d + (d === 1 ? 'st' : d === 2 ? 'nd' : d === 3 ? 'rd' : 'th') + ' of the month</option>').join('')
      + '</select></div></div>'
      + '</div></section>';

    /* Appearance */
    html += '<section class="card set-card"><div class="set-head"><span class="set-ic">' + ic('sun') + '</span><div><h3>Appearance</h3><p>Pick a theme, or follow your system setting.</p></div></div>'
      + '<div class="theme-opts">' + themeOpt('light', 'Light', 'sun') + themeOpt('dark', 'Dark', 'moon') + themeOpt('system', 'System', 'monitor') + '</div></section>';

    /* Currencies */
    html += '<section class="card set-card"><div class="set-head"><span class="set-ic">' + ic('globe') + '</span><div><h3>Currencies &amp; exchange rates</h3><p>Hold accounts in different currencies with manual rates you control.</p></div></div><div class="set-rows">'
      + '<div class="set-row"><div class="set-row-info"><div class="set-row-title">' + st.currencies.length + ' currencies available</div><div class="set-row-desc">Rates are stored on this device — no live feed, no surprises. Base currency: <b>' + esc(base) + '</b>.</div></div>'
      + '<div class="set-row-ctrl"><button type="button" class="btn btn-soft btn-sm" data-action="open-currencies">' + ic('globe') + 'Manage currencies &amp; rates</button></div></div>'
      + '</div></section>';

    /* Security */
    html += '<section class="card set-card"><div class="set-head"><span class="set-ic">' + ic('shield') + '</span><div><h3>Security &amp; PIN lock</h3><p>A 4-digit PIN keeps casual eyes out. It is stored only on this device.</p></div></div><div class="set-rows">'
      + '<div class="set-row"><div class="set-row-info"><div class="set-row-title">App lock</div><div class="set-row-desc">' + (hasPin ? 'PIN lock is active. You will be asked for your PIN when opening the app or after auto-lock.' : 'Set a PIN to require it when opening LedgerFlow.') + '</div></div>'
      + '<div class="set-row-ctrl">' + (hasPin ? '<span class="badge brand pin-status">' + ic('lock') + 'PIN is on</span>' : '<span class="badge pin-status">' + ic('lock') + 'PIN is off</span>') + '</div></div>'
      + '<div class="set-row"><div class="set-row-info"><div class="set-row-title">' + (hasPin ? 'Manage PIN' : 'Create a PIN') + '</div><div class="set-row-desc">' + (hasPin ? 'Change your PIN, remove it, or lock the app right now.' : 'Choose any 4 digits you can remember. There is no recovery — if you forget it, you would need to reset the app.') + '</div></div>'
      + '<div class="set-row-ctrl">' + (hasPin
        ? '<button type="button" class="btn btn-ghost btn-sm" data-action="pin-change">Change PIN</button>'
          + '<button type="button" class="btn btn-danger-soft btn-sm" data-action="pin-remove">Remove PIN</button>'
          + '<button type="button" class="btn btn-soft btn-sm" data-action="lock-now">' + ic('lock') + 'Lock now</button>'
        : '<button type="button" class="btn btn-primary btn-sm" data-action="pin-setup">' + ic('lock') + 'Set up PIN</button>') + '</div></div>'
      + '<div class="set-row"><div class="set-row-info"><div class="set-row-title">Auto-lock</div><div class="set-row-desc">Lock after a period of inactivity, or as soon as you switch away from the tab.</div></div>'
      + '<div class="set-row-ctrl"><select class="select" data-change="set-autolock" aria-label="Auto-lock timeout"' + (!hasPin ? ' disabled' : '') + '>'
      + lockOpts.map(([v, l]) => '<option value="' + v + '"' + (autoLock === v ? ' selected' : '') + '>' + l + '</option>').join('')
      + '</select></div></div>'
      + '</div></section>';

    /* Data & backup */
    html += '<section class="card set-card"><div class="set-head"><span class="set-ic">' + ic('download') + '</span><div><h3>Backups &amp; data</h3><p>Your data is yours. Export a full backup or take it to a spreadsheet at any time.</p></div></div>'
      + '<div class="export-grid">'
      + '<button type="button" class="export-tile" data-action="export-json"><span class="et-ic">' + ic('download') + '</span><span><b>Export JSON</b><small>Full backup of every record</small></span></button>'
      + '<button type="button" class="export-tile" data-action="export-csv"><span class="et-ic">' + ic('receipt') + '</span><span><b>Export CSV</b><small>Transactions for spreadsheets</small></span></button>'
      + '<button type="button" class="export-tile" data-action="import-json"><span class="et-ic">' + ic('upload') + '</span><span><b>Import JSON</b><small>Restore a LedgerFlow backup</small></span></button>'
      + '<button type="button" class="export-tile" data-action="import-csv"><span class="et-ic">' + ic('upload') + '</span><span><b>Import CSV</b><small>Add transactions from a CSV file</small></span></button>'
      + '</div>'
      + '<p class="field-hint" style="margin-top:12px">Importing JSON replaces everything currently in the app. Importing CSV adds rows on top of existing data and skips invalid lines. CSV columns: Date, Type, Amount, Currency, Account, To Account, Category, Note.</p>'
      + '</section>';

    /* Danger */
    html += '<section class="card set-card danger"><div class="set-head"><span class="set-ic" style="background:var(--danger-soft);color:var(--danger)">' + ic('trash') + '</span><div><h3>Start over</h3><p>Erase everything on this device and return to the welcome screen.</p></div></div>'
      + '<div class="set-row" style="border-top:0;padding:0"><div class="set-row-info"><div class="set-row-title">Erase all data</div><div class="set-row-desc">Deletes all transactions, accounts, categories, budgets, goals, recurring entries, currencies and settings — including your PIN. This cannot be undone.</div></div>'
      + '<div class="set-row-ctrl"><button type="button" class="btn btn-danger-soft btn-sm" data-action="erase-all">' + ic('trash') + 'Erase everything</button></div></div></section>';

    /* About */
    const standalone = window.matchMedia && window.matchMedia('(display-mode: standalone)').matches;
    html += '<section class="card set-card"><div class="set-head"><span class="set-ic">' + ic('info') + '</span><div><h3>About LedgerFlow</h3><p>A private, offline-first budgeting app that runs entirely in your browser.</p></div></div>'
      + '<div class="set-stat-grid"><div class="set-stat"><strong>' + st.transactions.length + '</strong><span>transactions stored</span></div>'
      + '<div class="set-stat"><strong>' + st.categories.length + '</strong><span>categories</span></div>'
      + '<div class="set-stat"><strong>' + st.currencies.length + '</strong><span>currencies</span></div></div>'
      + '<div class="set-row" style="margin-top:14px"><div class="set-row-info"><div class="set-row-title">Install as an app</div><div class="set-row-desc">Add LedgerFlow to your home screen or desktop. It works offline and opens like a native app.</div></div>'
      + '<div class="set-row-ctrl">' + (standalone ? '<span class="badge brand">' + ic('check') + 'Installed</span>' : '<button type="button" class="btn btn-soft btn-sm" data-action="install-app">' + ic('download') + 'Install app</button>') + '</div></div>'
      + '<p class="field-hint" style="margin-top:14px">LedgerFlow 1.0 · No accounts, no bank connections, no ads, no trackers. Data lives in your browser\'s IndexedDB on this device.</p>'
      + '</section>';

    html += '</div>';
    return html;
  };
})();
