/* ============================================================
   LedgerFlow — views (part 1): shell, overview, transactions, accounts, categories
   ============================================================ */
(function () {
  'use strict';
  const LF = window.LF;
  const esc = LF.esc, ic = LF.icon;
  const views = LF.views = LF.views || {};
  const D = LF.dates;

  /* ============ Shell ============ */
  LF.VIEW_META = {
    overview: { title: 'Overview', sub: () => D.fmtWeekdayLong() },
    transactions: { title: 'Transactions', sub: () => 'Search, filter and edit every entry' },
    budgets: { title: 'Budgets', sub: () => 'Limits that keep spending on track' },
    accounts: { title: 'Accounts', sub: () => 'Wallets, cards and bank balances in one place' },
    goals: { title: 'Savings goals', sub: () => "What you're setting money aside for" },
    recurring: { title: 'Recurring', sub: () => 'Scheduled income and bills that post themselves' },
    categories: { title: 'Categories', sub: () => 'Organise spending and income your way' },
    settings: { title: 'Settings', sub: () => 'Preferences, currency, security and backups' },
  };
  const NAV_MAIN = [
    ['overview', 'Overview', 'home', '#/app'],
    ['transactions', 'Transactions', 'receipt', '#/app/transactions'],
    ['budgets', 'Budgets', 'gauge', '#/app/budgets'],
    ['accounts', 'Accounts', 'wallet', '#/app/accounts'],
    ['goals', 'Goals', 'target', '#/app/goals'],
  ];
  const NAV_MANAGE = [
    ['recurring', 'Recurring', 'repeat', '#/app/recurring'],
    ['categories', 'Categories', 'grid', '#/app/categories'],
    ['settings', 'Settings', 'settings', '#/app/settings'],
  ];

  LF.renderSidebar = function (active) {
    const link = (n) => '<a class="side-link' + (active === n[0] ? ' active' : '') + '" href="' + n[3] + '">' + ic(n[2]) + '<span>' + n[1] + '</span></a>';
    return '<div class="side-head"><a class="brand" href="#/">'
      + '<svg class="brand-mark" aria-hidden="true"><use href="#i-logo"/></svg><span class="brand-name">LedgerFlow</span></a></div>'
      + '<button type="button" class="btn btn-primary side-add" data-action="open-add" data-type="expense">' + ic('plus') + 'Add transaction</button>'
      + '<div class="side-label">Workspace</div>' + NAV_MAIN.map(link).join('')
      + '<div class="side-label">Plan &amp; manage</div>' + NAV_MANAGE.map(link).join('')
      + '<div class="side-foot">'
      + '<div class="privacy-note">' + ic('shield') + '<span><b>Private &amp; offline.</b> Your data stays on this device.</span></div>'
      + '<div class="side-tools">'
      + '<button type="button" class="side-tool" data-action="toggle-theme">' + ic('moon', 't-ic-moon') + ic('sun', 't-ic-sun') + 'Theme</button>'
      + '<button type="button" class="side-tool" data-action="open-more">' + ic('more') + 'Menu</button>'
      + '</div></div>';
  };

  LF.renderTopbar = function (viewId) {
    const meta = LF.VIEW_META[viewId] || { title: 'Overview', sub: () => '' };
    const hasPin = window.LFAuth && window.LFAuth.hasPin();
    return '<div class="topbar-left">'
      + '<a class="m-brand" href="#/app" aria-label="LedgerFlow home"><svg width="32" height="32" aria-hidden="true"><use href="#i-logo"/></svg></a>'
      + '<div class="topbar-title"><h1>' + meta.title + '</h1><p class="topbar-sub">' + esc(meta.sub()) + '</p></div></div>'
      + '<div class="topbar-actions">'
      + '<button type="button" class="icon-btn bordered" data-action="toggle-theme" aria-label="Toggle color theme" title="Toggle theme">'
      + '<svg class="ic t-ic-moon"><use href="#i-moon"/></svg><svg class="ic t-ic-sun"><use href="#i-sun"/></svg></button>'
      + (hasPin ? '<button type="button" class="icon-btn bordered" data-action="lock-now" aria-label="Lock app" title="Lock app">' + ic('lock') + '</button>' : '')
      + '</div>';
  };

  LF.renderBottomNav = function (viewId) {
    const mainIds = ['overview', 'transactions', 'budgets', 'accounts', 'goals'];
    const moreActive = !mainIds.slice(0, 3).includes(viewId) && viewId !== 'overview' && viewId !== 'transactions' && viewId !== 'budgets';
    const item = (id, label, icon, href) => '<a class="bn-item' + (viewId === id ? ' active' : '') + '" href="' + href + '">' + ic(icon) + '<span>' + label + '</span></a>';
    return item('overview', 'Overview', 'home', '#/app')
      + item('transactions', 'Transactions', 'receipt', '#/app/transactions')
      + '<button type="button" class="bn-add" data-action="open-add" data-type="expense" aria-label="Add transaction">' + ic('plus') + '</button>'
      + item('budgets', 'Budgets', 'gauge', '#/app/budgets')
      + '<button type="button" class="bn-item' + (moreActive ? ' active' : '') + '" data-action="open-more">' + ic('more') + '<span>More</span></button>';
  };

  /* ============ Shared partials ============ */
  function txRow(tx) {
    const acc = LF.account(tx.accountId);
    const cur = acc ? acc.currency : LF.baseCode();
    let bg, color, icon, title, sub, amt, cls;
    if (tx.type === 'transfer') {
      const to = LF.account(tx.toAccountId);
      bg = LF.hexA('#3f6fc4', .14); color = '#3f6fc4'; icon = '⇄';
      title = 'Transfer';
      sub = (acc ? acc.name : 'Unknown') + ' → ' + (to ? to.name : 'Unknown') + (tx.note ? ' · ' + tx.note : '');
      amt = '\u2212' + LF.fmtMoney(Math.abs(tx.amount), cur);
      cls = 'transfer';
    } else {
      const cat = LF.catOrFallback(tx.categoryId, tx.type);
      bg = LF.hexA(cat.color, .15); color = cat.color; icon = cat.icon;
      title = cat.name;
      sub = (acc ? acc.name : 'Unknown account') + (tx.note ? ' · ' + tx.note : '');
      amt = (tx.type === 'income' ? '+' : '\u2212') + LF.fmtMoney(Math.abs(tx.amount), cur);
      cls = tx.type === 'income' ? 'pos' : 'neg';
    }
    return '<button type="button" class="tx-row" data-action="edit-tx" data-id="' + esc(tx.id) + '" data-tx-id="' + esc(tx.id) + '">'
      + '<span class="tx-ic" style="background:' + bg + ';color:' + color + '">' + esc(icon) + '</span>'
      + '<span class="tx-main"><span class="tx-title">' + esc(title) + (tx.recurringId ? ic('repeat') : '') + '</span>'
      + '<span class="tx-sub">' + esc(sub) + '</span></span>'
      + '<span class="tx-right"><span class="tx-amt ' + cls + '">' + amt + '</span>'
      + '<span class="tx-date">' + esc(D.fmtDate(tx.date)) + '</span></span></button>';
  }
  LF.txRow = txRow;

  function sortTxs(txs) {
    return txs.slice().sort((a, b) => (a.date === b.date ? (b.createdAt || 0) - (a.createdAt || 0) : (a.date < b.date ? 1 : -1)));
  }
  LF.sortTxs = sortTxs;

  /* ============ Overview ============ */
  views.overview = function () {
    const st = LF.state, ui = LF.ui;
    const range = LF.periodRange(ui.period, ui.anchor);
    const txs = LF.periodTxs(range);
    const sum = LF.summarize(txs);
    const prevRange = LF.prevRange(ui.period, range);
    const prevSum = prevRange ? LF.summarize(LF.periodTxs(prevRange)) : null;
    const netWorth = LF.netWorth();

    function delta(cur, prev, invertBad) {
      if (!prevRange || !prevSum) return '<span>All recorded time</span>';
      if (prev <= 0.004) return '<span>' + (cur > 0.004 ? 'No activity in prior period' : 'No activity yet') + '</span>';
      const change = (cur - prev) / prev;
      if (Math.abs(change) < 0.005) return '<span>Same as previous period</span>';
      const up = change > 0;
      const good = invertBad ? !up : up;
      return '<span class="delta ' + (good ? 'good' : 'bad') + '">' + ic(up ? 'arrow-ur' : 'arrow-dl') + Math.abs(change * 100).toFixed(0) + '%</span><span>' + LF.periodUnitLabel(ui.period) + '</span>';
    }

    const periodTabs = ['day', 'week', 'month', 'year', 'all'].map((p) =>
      '<button type="button" class="' + (ui.period === p ? 'active' : '') + '" data-action="set-period" data-period="' + p + '">' + p[0].toUpperCase() + p.slice(1) + '</button>'
    ).join('');

    let html = '<div class="dash-toolbar"><div class="period-bar">'
      + '<div class="seg" role="tablist" aria-label="Period">' + periodTabs + '</div>'
      + (ui.period !== 'all' ? '<div class="period-nav">'
        + '<button type="button" class="icon-btn" data-action="prev-period" aria-label="Previous period">' + ic('chev-left') + '</button>'
        + '<span class="period-label">' + esc(LF.periodLabel(ui.period, range)) + '</span>'
        + '<button type="button" class="icon-btn" data-action="next-period" aria-label="Next period">' + ic('chev-right') + '</button></div>'
        + '<button type="button" class="period-today" data-action="today-period">Today</button>' : '')
      + '</div></div>';

    if (!st.transactions.length) {
      html += '<div class="welcome-card"><div class="welcome-copy"><h3>' + esc(LF.greeting()) + (st.settings.name ? ', ' + esc(st.settings.name) : '') + ' 👋</h3>'
        + '<p>Welcome to LedgerFlow. Log your first expense in a couple of taps — or load realistic sample data to explore charts, budgets and goals before adding your own numbers.</p></div>'
        + '<div class="welcome-actions"><button type="button" class="btn btn-primary btn-sm" data-action="open-add" data-type="expense">' + ic('plus') + 'Add transaction</button>'
        + '<button type="button" class="btn btn-ghost btn-sm" data-action="load-sample">' + ic('zap') + 'Load sample month</button></div></div>';
    }

    html += '<div class="kpi-grid">'
      + '<div class="card kpi"><div class="kpi-top"><span class="kpi-label">Net worth</span><span class="kpi-icon brand">' + ic('wallet') + '</span></div>'
      + '<div class="kpi-value" data-kpi="networth">' + LF.money(netWorth) + '</div><div class="kpi-foot"><span>Across ' + st.accounts.length + ' account' + (st.accounts.length === 1 ? '' : 's') + ' · all time</span></div></div>'
      + '<div class="card kpi"><div class="kpi-top"><span class="kpi-label">Income</span><span class="kpi-icon brand">' + ic('arrow-dl') + '</span></div>'
      + '<div class="kpi-value" data-kpi="income">' + LF.money(sum.income) + '</div><div class="kpi-foot">' + delta(sum.income, prevSum ? prevSum.income : 0, false) + '</div></div>'
      + '<div class="card kpi"><div class="kpi-top"><span class="kpi-label">Expenses</span><span class="kpi-icon expense">' + ic('arrow-ur') + '</span></div>'
      + '<div class="kpi-value" data-kpi="expense">' + LF.money(sum.expense) + '</div><div class="kpi-foot">' + delta(sum.expense, prevSum ? prevSum.expense : 0, true) + '</div></div>'
      + '<div class="card kpi"><div class="kpi-top"><span class="kpi-label">Net <span style="font-weight:500">· ' + esc(ui.period === 'all' ? 'all time' : ui.period) + '</span></span><span class="kpi-icon info">' + ic('trending-up') + '</span></div>'
      + '<div class="kpi-value ' + (sum.net > 0.004 ? 'pos' : sum.net < -0.004 ? 'neg' : '') + '" data-kpi="net">' + (sum.net < -0.004 ? '\u2212' : sum.net > 0.004 ? '+' : '') + LF.money(Math.abs(sum.net)) + '</div>'
      + '<div class="kpi-foot"><span>' + (sum.net > 0.004 ? 'Saved this period' : sum.net < -0.004 ? 'Spent more than earned' : 'Income minus expenses') + '</span></div></div>'
      + '</div>';

    /* Donut */
    const mode = ui.chartMode;
    const byCat = new Map();
    txs.forEach((t) => {
      if (t.type !== mode) return;
      const cat = LF.catOrFallback(t.categoryId, t.type);
      const key = cat.id || (mode === 'income' ? '_inc' : '_exp');
      const prev = byCat.get(key) || { label: cat.name, icon: cat.icon, color: cat.color, value: 0 };
      prev.value += LF.txBaseAmount(t);
      byCat.set(key, prev);
    });
    const segments = Array.from(byCat.values()).sort((a, b) => b.value - a.value);
    const segTotal = segments.reduce((s, x) => s + x.value, 0);
    let chartCard = '<div class="card card-pad chart-card">'
      + '<div class="card-head"><div><h3 class="card-title">' + (mode === 'expense' ? 'Spending breakdown' : 'Income breakdown') + '</h3>'
      + '<p class="card-sub">' + esc(LF.periodLabel(ui.period, range)) + '</p></div>'
      + '<div class="seg"><button type="button" class="' + (mode === 'expense' ? 'active' : '') + '" data-action="set-chart-mode" data-mode="expense">Expenses</button>'
      + '<button type="button" class="' + (mode === 'income' ? 'active' : '') + '" data-action="set-chart-mode" data-mode="income">Income</button></div></div>';
    if (!segments.length) {
      chartCard += LF.emptyState(mode === 'expense' ? 'gauge' : 'coins', mode === 'expense' ? 'No spending in this period' : 'No income in this period',
        mode === 'expense' ? 'Add an expense or switch the period to see where your money goes.' : 'Add an income entry or switch the period to see your earnings.',
        '<button type="button" class="btn btn-soft btn-sm" data-action="open-add" data-type="' + (mode === 'expense' ? 'expense' : 'income') + '">' + ic('plus') + 'Add ' + mode + '</button>');
    } else {
      chartCard += '<div class="donut-layout"><div class="donut-wrap">' + LF.donutSVG(segments, { size: 204, thickness: 26, label: mode + ' by category' })
        + '<div class="donut-center"><small>' + (mode === 'expense' ? 'Spent' : 'Earned') + '</small><strong class="num">' + LF.money(segTotal) + '</strong><em>' + LF.periodLabel(ui.period, range) + '</em></div></div>'
        + '<div class="legend">' + segments.map((s) => '<div class="legend-row"><span class="legend-ic" style="background:' + LF.hexA(s.color, .15) + '">' + esc(s.icon) + '</span>'
          + '<span class="legend-name">' + esc(s.label) + '</span><span class="legend-val">' + LF.money(s.value) + '</span>'
          + '<span class="legend-pct">' + Math.round((s.value / segTotal) * 100) + '%</span></div>').join('') + '</div></div>';
    }
    chartCard += '</div>';

    /* Cash flow */
    const months = LF.cashflowMonths(6);
    const hasCf = months.some((m) => m.income > 0 || m.expense > 0);
    let cfCard = '<div class="card card-pad"><div class="card-head"><div><h3 class="card-title">Cash flow</h3><p class="card-sub">Income vs expenses · last 6 months</p></div>'
      + '<div class="cf-legend"><span><i style="background:var(--income)"></i>Income</span><span><i style="background:var(--expense);opacity:.82"></i>Expenses</span></div></div>';
    if (!hasCf) cfCard += LF.emptyState('trending-up', 'Nothing to chart yet', 'Once you record income and expenses, you will see how your months compare.');
    else cfCard += '<div class="cf-chart">' + LF.cfBarsHTML(months) + '</div>';
    cfCard += '</div>';

    /* Recent transactions */
    const recent = sortTxs(st.transactions).slice(0, 6);
    let recentCard = '<div class="card card-pad"><div class="card-head"><div><h3 class="card-title">Recent transactions</h3><p class="card-sub">' + st.transactions.length + ' recorded in total</p></div>'
      + '<a class="card-link" href="#/app/transactions">View all' + ic('chev-right') + '</a></div>';
    if (!recent.length) recentCard += LF.emptyState('receipt', 'No transactions yet', 'Your expenses, income and transfers will show up here.');
    else recentCard += '<div class="tx-list">' + recent.map(txRow).join('') + '</div>';
    recentCard += '</div>';

    /* Budget card */
    const pb = LF.primaryBudget();
    let budgetCard = '<div class="card card-pad">';
    if (!pb) {
      budgetCard += '<div class="card-head"><div><h3 class="card-title">Budget</h3><p class="card-sub">No budget set yet</p></div></div>'
        + LF.emptyState('gauge', 'Give every month a plan', 'Set an overall monthly limit and see how much is safe to spend each day.',
          '<button type="button" class="btn btn-soft btn-sm" data-action="open-budget-add" data-kind="overall">' + ic('plus') + 'Set a budget</button>')
        + '</div>';
    } else {
      const bi = LF.budgetInfo(pb);
      const pct = bi.pct;
      const status = LF.statusFor(pct);
      const ringCenter = '<strong>' + Math.round(pct * 100) + '%</strong><span>used</span>';
      const label = (pb.period === 'week' ? 'Weekly' : 'Monthly') + ' budget';
      budgetCard += '<div class="card-head"><div><h3 class="card-title">' + label + '</h3><p class="card-sub">' + esc(bi.label) + '</p></div>'
        + '<a class="card-link" href="#/app/budgets">Manage' + ic('chev-right') + '</a></div>'
        + '<div class="budget-main">' + LF.ringHTML(pct, { width: 106, strokeWidth: 9, center: ringCenter, warnAt: .85 })
        + '<div class="budget-info"><div class="b-label">' + (bi.over ? 'Over budget by' : 'Left to spend') + '</div>'
        + '<div class="budget-left num">' + LF.money(Math.abs(bi.remaining)) + ' <small>' + (bi.over ? '' : 'of ' + LF.money(bi.amount)) + '</small></div>'
        + '<div class="budget-meta">' + (bi.over ? 'Spent ' + LF.money(bi.spent) + ' of ' + LF.money(bi.amount) : (bi.daysLeft > 0 ? '≈ ' + LF.money(Math.max(0, bi.daily)) + ' / day for ' + bi.daysLeft + ' day' + (bi.daysLeft === 1 ? '' : 's') + ' left' : 'Period ends today')) + '</div>'
        + '<div class="budget-bar"><i class="' + (status === 'over' ? 'over' : status === 'warn' ? 'warn' : '') + '" style="width:' + Math.min(100, Math.round(pct * 100)) + '%"></i></div></div></div>';
      const catBudgets = st.budgets.filter((b) => b.kind === 'category' && LF.category(b.categoryId)).map((b) => ({ b, info: LF.budgetInfo(b) })).sort((a, b2) => b2.info.pct - a.info.pct).slice(0, 3);
      if (catBudgets.length) {
        budgetCard += '<div class="cb-list">' + catBudgets.map(({ b, info }) => {
          const cat = LF.category(b.categoryId);
          const stt = LF.statusFor(info.pct);
          return '<div class="cb-row"><div class="cb-row-top"><span class="cb-name">' + esc(cat.icon) + ' ' + esc(cat.name) + '</span>'
            + '<span class="cb-val">' + LF.money(info.spent) + ' / ' + LF.money(info.amount) + '</span></div>'
            + '<div class="budget-bar"><i class="' + (stt === 'over' ? 'over' : stt === 'warn' ? 'warn' : '') + '" style="width:' + Math.min(100, Math.round(info.pct * 100)) + '%"></i></div></div>';
        }).join('') + '</div>';
      }
      budgetCard += '</div>';
    }

    /* Accounts card */
    let accCard = '<div class="card card-pad"><div class="card-head"><div><h3 class="card-title">Accounts</h3><p class="card-sub">Balances in each currency</p></div>'
      + '<a class="card-link" href="#/app/accounts">Manage' + ic('chev-right') + '</a></div><div class="mini-list">'
      + st.accounts.map((a) => {
        const bal = LF.accountBalance(a.id);
        const base = LF.toBase(bal, a.currency);
        const sub = a.currency !== LF.baseCode() ? '≈ ' + LF.money(base) + ' · ' + a.currency : a.currency + ' · ' + LF.accountTxCount(a.id) + ' transaction' + (LF.accountTxCount(a.id) === 1 ? '' : 's');
        return '<div class="mini-row">' + LF.acctTile(a) + '<div class="mini-main"><div class="mini-name">' + esc(a.name) + '</div><div class="mini-sub">' + esc(sub) + '</div></div>'
          + '<div class="mini-val' + (bal < 0 ? ' neg' : '') + '">' + LF.fmtMoney(bal, a.currency) + '</div></div>';
      }).join('')
      + '</div><div class="card-foot"><span>Total net worth</span><b>' + LF.money(netWorth) + '</b></div></div>';

    /* Goals mini */
    let goalCard = '';
    if (st.goals.length) {
      const goals = st.goals.slice().sort((a, b) => (b.saved / Math.max(1, b.target)) - (a.saved / Math.max(1, a.target))).slice(0, 3);
      goalCard = '<div class="card card-pad"><div class="card-head"><div><h3 class="card-title">Savings goals</h3><p class="card-sub">' + st.goals.length + ' active goal' + (st.goals.length === 1 ? '' : 's') + '</p></div>'
        + '<a class="card-link" href="#/app/goals">View all' + ic('chev-right') + '</a></div>'
        + goals.map((g) => {
          const pct = Math.min(1, (Number(g.saved) || 0) / Math.max(1, Number(g.target) || 1));
          return '<div class="mini-goal"><div class="mini-goal-top"><span class="mini-tile" style="background:' + LF.hexA(g.color, .15) + '">' + esc(g.icon) + '</span>'
            + '<div class="mini-main"><div class="mini-name">' + esc(g.name) + '</div><div class="mini-sub">' + LF.money(Number(g.saved) || 0) + ' of ' + LF.money(Number(g.target) || 0) + '</div></div>'
            + '<span class="badge ' + (pct >= 1 ? 'brand' : '') + '">' + Math.round(pct * 100) + '%</span></div>'
            + '<div class="budget-bar"><i style="width:' + Math.round(pct * 100) + '%;background:' + esc(g.color || 'var(--brand)') + '"></i></div></div>';
        }).join('') + '</div>';
    } else {
      goalCard = '<div class="card card-pad"><div class="card-head"><div><h3 class="card-title">Savings goals</h3><p class="card-sub">Put money aside for what matters</p></div></div>'
        + LF.emptyState('target', 'No goals yet', 'Create a goal for a trip, a new laptop or a rainy day fund.',
          '<button type="button" class="btn btn-soft btn-sm" data-action="open-goal-add">' + ic('plus') + 'New goal</button>') + '</div>';
    }

    /* Upcoming recurring */
    const upcoming = st.recurring.filter((r) => !r.paused && r.nextDate).sort((a, b) => (a.nextDate < b.nextDate ? -1 : 1)).slice(0, 3);
    let upCard = '';
    if (upcoming.length) {
      upCard = '<div class="card card-pad"><div class="card-head"><div><h3 class="card-title">Upcoming</h3><p class="card-sub">Scheduled recurring entries</p></div>'
        + '<a class="card-link" href="#/app/recurring">All recurring' + ic('chev-right') + '</a></div><div class="mini-list">'
        + upcoming.map((r) => {
          const acc = LF.account(r.accountId);
          const cur = acc ? acc.currency : LF.baseCode();
          const cat = r.type === 'transfer' ? null : LF.catOrFallback(r.categoryId, r.type);
          const icon = r.type === 'transfer' ? '⇄' : cat.icon;
          const color = r.type === 'transfer' ? '#3f6fc4' : cat.color;
          const title = r.type === 'transfer' ? 'Transfer' : cat.name;
          const days = D.dayDiff(r.nextDate, D.todayStr());
          const when = days <= 0 ? 'Due now' : days === 1 ? 'Tomorrow' : 'In ' + days + ' days';
          return '<div class="mini-row"><span class="mini-tile" style="background:' + LF.hexA(color, .15) + '">' + esc(icon) + '</span>'
            + '<div class="mini-main"><div class="mini-name">' + esc(title) + '</div><div class="mini-sub">' + esc(when) + ' · ' + esc(D.fmtDate(r.nextDate)) + '</div></div>'
            + '<div class="mini-val' + (r.type === 'income' ? ' pos' : '') + '">' + (r.type === 'income' ? '+' : r.type === 'expense' ? '\u2212' : '') + LF.fmtMoney(r.amount, cur) + '</div></div>';
        }).join('') + '</div></div>';
    }

    html += '<div class="dash-grid"><div class="stack-col">' + chartCard + cfCard + recentCard + '</div>'
      + '<div class="stack-col">' + budgetCard + accCard + goalCard + upCard + '</div></div>';
    return html;
  };

  /* ============ Transactions ============ */
  LF.filteredTxs = function () {
    const f = LF.ui.txFilter || { search: '', type: 'all', accountId: 'all', categoryId: 'all' };
    const q = (f.search || '').trim().toLowerCase();
    return sortTxs(LF.state.transactions.filter((t) => {
      if (f.type !== 'all' && t.type !== f.type) return false;
      if (f.accountId !== 'all' && t.accountId !== f.accountId && t.toAccountId !== f.accountId) return false;
      if (f.categoryId !== 'all' && t.categoryId !== f.categoryId) return false;
      if (q) {
        const acc = LF.account(t.accountId), to = LF.account(t.toAccountId);
        const cat = LF.catOrFallback(t.categoryId, t.type);
        const hay = [t.note || '', cat.name, acc ? acc.name : '', to ? to.name : '', String(t.amount), t.date].join(' ').toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    }));
  };

  LF.renderTxListHTML = function (txs) {
    const ui = LF.ui;
    const hasAny = LF.state.transactions.length > 0;
    if (!txs.length) {
      if (!hasAny) {
        return '<div class="card card-pad">' + LF.emptyState('receipt', 'No transactions yet', 'Tap the plus button to log your first expense in a couple of taps.',
          '<button type="button" class="btn btn-primary btn-sm" data-action="open-add" data-type="expense">' + ic('plus') + 'Add transaction</button>') + '</div>';
      }
      return '<div class="card card-pad">' + LF.emptyState('search', 'No matching transactions', 'Try a different search, or clear the filters to see everything.',
        '<button type="button" class="btn btn-ghost btn-sm" data-action="tx-clear-filters">Clear filters</button>') + '</div>';
    }
    const shown = txs.slice(0, ui.txLimit || 100);
    const groups = new Map();
    shown.forEach((t) => { if (!groups.has(t.date)) groups.set(t.date, []); groups.get(t.date).push(t); });
    let out = '<div class="card card-pad" style="padding:10px 12px 12px">';
    groups.forEach((list, date) => {
      const day = LF.summarize(list);
      const dayNet = day.income - day.expense;
      let totalTxt = '';
      if (day.income > 0.004 && day.expense > 0.004) totalTxt = '+' + LF.money(day.income) + ' / \u2212' + LF.money(day.expense);
      else if (day.income > 0.004) totalTxt = '+' + LF.money(day.income);
      else if (day.expense > 0.004) totalTxt = '\u2212' + LF.money(day.expense);
      else totalTxt = '';
      out += '<div class="tx-group-head"><span>' + esc(D.relDayLabel(date)) + '</span><span class="tx-group-total">' + totalTxt + '</span></div>';
      out += list.map(txRow).join('');
    });
    if (txs.length > shown.length) {
      out += '<div class="tx-load-more"><button type="button" class="btn btn-ghost btn-sm" data-action="tx-show-more">Show more (' + (txs.length - shown.length) + ' remaining)</button></div>';
    }
    out += '</div>';
    return out;
  };

  LF.renderTxSummaryHTML = function (txs) {
    const s = LF.summarize(txs);
    const transfers = txs.filter((t) => t.type === 'transfer').length;
    return '<b>' + txs.length + '</b> transaction' + (txs.length === 1 ? '' : 's')
      + ' · Income <b class="pos">' + LF.money(s.income) + '</b> · Expenses <b>' + LF.money(s.expense) + '</b>'
      + (transfers ? ' · <b>' + transfers + '</b> transfer' + (transfers === 1 ? '' : 's') : '');
  };

  views.transactions = function () {
    const st = LF.state, f = LF.ui.txFilter;
    const cats = st.categories.slice().sort((a, b) => a.name.localeCompare(b.name));
    const txs = LF.filteredTxs();
    const activeFilters = f.search || f.type !== 'all' || f.accountId !== 'all' || f.categoryId !== 'all';
    return '<div class="page-head"><div><h2>All transactions</h2><p>Every expense, income and transfer you have recorded. Click a row to edit it.</p></div>'
      + '<div class="page-actions"><button type="button" class="btn btn-primary btn-sm" data-action="open-add" data-type="expense">' + ic('plus') + 'Add transaction</button></div></div>'
      + '<div class="card toolbar-card">'
      + '<div class="input-group">' + ic('search') + '<input class="input" id="tx-search" type="search" placeholder="Search notes, categories, accounts…" value="' + esc(f.search) + '" data-input="tx-search" aria-label="Search transactions" /></div>'
      + '<div class="seg" role="tablist" aria-label="Transaction type">'
      + [['all', 'All'], ['expense', 'Expenses'], ['income', 'Income'], ['transfer', 'Transfers']].map(([v, l]) =>
        '<button type="button" class="' + (f.type === v ? 'active' : '') + '" data-action="tx-type-filter" data-type="' + v + '">' + l + '</button>').join('')
      + '</div>'
      + '<select class="select" data-change="tx-account-filter" aria-label="Filter by account"><option value="all">All accounts</option>'
      + st.accounts.map((a) => '<option value="' + esc(a.id) + '"' + (f.accountId === a.id ? ' selected' : '') + '>' + esc(a.name) + '</option>').join('') + '</select>'
      + '<select class="select" data-change="tx-cat-filter" aria-label="Filter by category"><option value="all">All categories</option>'
      + cats.map((c) => '<option value="' + esc(c.id) + '"' + (f.categoryId === c.id ? ' selected' : '') + '>' + esc(c.icon + ' ' + c.name) + ' · ' + c.type + '</option>').join('') + '</select>'
      + '<button type="button" class="btn btn-plain btn-sm" id="tx-clear-btn" data-action="tx-clear-filters"' + (activeFilters ? '' : ' hidden') + '>Clear</button>'
      + '</div>'
      + '<div class="tx-summary" id="tx-summary">' + LF.renderTxSummaryHTML(txs) + '</div>'
      + '<div id="tx-list">' + LF.renderTxListHTML(txs) + '</div>';
  };

  /* ============ Accounts ============ */
  views.accounts = function () {
    const st = LF.state;
    const nw = LF.netWorth();
    let html = '<div class="page-head"><div><h2>Accounts</h2><p>Money lives in wallets, cards and banks. Keep each one separate — LedgerFlow converts everything to ' + esc(LF.baseCode()) + ' for totals.</p></div>'
      + '<div class="page-actions"><button type="button" class="btn btn-ghost btn-sm" data-action="open-add" data-type="transfer">' + ic('swap') + 'Transfer</button>'
      + '<button type="button" class="btn btn-primary btn-sm" data-action="open-account-add">' + ic('plus') + 'Add account</button></div></div>'
      + '<div class="worth-card"><div><div class="worth-label">Total net worth</div><div class="worth-value num">' + LF.money(nw) + '</div>'
      + '<div class="worth-note">' + st.accounts.length + ' account' + (st.accounts.length === 1 ? '' : 's') + ' · all balances converted to ' + esc(LF.baseCode()) + '</div></div>'
      + '<div class="worth-actions"><button type="button" class="btn btn-light btn-sm" data-action="open-account-add">' + ic('plus') + 'Add account</button>'
      + '<button type="button" class="btn btn-outline-light btn-sm" data-action="open-add" data-type="transfer">' + ic('swap') + 'New transfer</button></div></div>';
    if (!st.accounts.length) {
      html += '<div class="card card-pad">' + LF.emptyState('wallet', 'No accounts yet', 'Add a cash wallet, a bank account or a credit card to start tracking balances.',
        '<button type="button" class="btn btn-primary btn-sm" data-action="open-account-add">' + ic('plus') + 'Add account</button>') + '</div>';
    } else {
      html += '<div class="acct-grid">' + st.accounts.map((a) => {
        const bal = LF.accountBalance(a.id);
        const cur = a.currency || LF.baseCode();
        const count = LF.accountTxCount(a.id);
        const baseNote = cur !== LF.baseCode() ? '≈ ' + LF.money(LF.toBase(bal, cur)) + ' · 1 ' + LF.baseCode() + ' = ' + LF.fmtNum(LF.cur(cur).rate / LF.cur(LF.baseCode()).rate, 4) + ' ' + cur : 'Opening balance ' + LF.fmtMoney(Number(a.openingBalance) || 0, cur);
        return '<div class="card acct-card" style="--c:' + esc(a.color || '#0f8f6b') + '">'
          + '<div class="acct-top"><span class="acct-icon">' + esc(a.icon || '💳') + '</span>'
          + '<div class="acct-title"><h3>' + esc(a.name) + '</h3><div class="acct-cur">' + esc(cur) + ' · ' + esc(LF.cur(cur).name) + '</div></div>'
          + '<div class="acct-menu"><button type="button" class="icon-btn sm" data-action="open-account-edit" data-id="' + esc(a.id) + '" aria-label="Edit ' + esc(a.name) + '">' + ic('edit') + '</button>'
          + '<button type="button" class="icon-btn sm danger" data-action="delete-account" data-id="' + esc(a.id) + '" aria-label="Delete ' + esc(a.name) + '">' + ic('trash') + '</button></div></div>'
          + '<div class="acct-balance num' + (bal < 0 ? ' neg' : '') + '">' + LF.fmtMoney(bal, cur) + '</div>'
          + '<div class="acct-sub">' + esc(baseNote) + '</div>'
          + '<div class="acct-foot"><span><b>' + count + '</b> transaction' + (count === 1 ? '' : 's') + '</span>'
          + '<span>Current balance</span></div></div>';
      }).join('') + '</div>';
    }
    return html;
  };

  /* ============ Categories ============ */
  views.categories = function () {
    const st = LF.state;
    const tab = LF.ui.catTab === 'income' ? 'income' : 'expense';
    const list = st.categories.filter((c) => c.type === tab);
    const budgets = st.budgets.filter((b) => b.kind === 'category');
    const counts = (type) => st.categories.filter((c) => c.type === type).length;
    let html = '<div class="page-head"><div><h2>Categories</h2><p>Group your spending and income the way you think about it. Pick any emoji and colour.</p></div>'
      + '<div class="page-actions"><button type="button" class="btn btn-primary btn-sm" data-action="open-category-add">' + ic('plus') + 'New category</button></div></div>'
      + '<div class="cat-tabs-row"><div class="seg" role="tablist" aria-label="Category type">'
      + '<button type="button" class="' + (tab === 'expense' ? 'active' : '') + '" data-action="set-cat-tab" data-tab="expense">Expenses · ' + counts('expense') + '</button>'
      + '<button type="button" class="' + (tab === 'income' ? 'active' : '') + '" data-action="set-cat-tab" data-tab="income">Income · ' + counts('income') + '</button>'
      + '</div><span class="muted" style="font-size:12.5px">' + (tab === 'expense' ? 'Categories you spend from' : 'Where your money comes in') + '</span></div>';
    if (!list.length) {
      html += '<div class="card card-pad">' + LF.emptyState('grid', 'No ' + tab + ' categories', 'Create a category to start organising your ' + tab + '.',
        '<button type="button" class="btn btn-primary btn-sm" data-action="open-category-add" data-type="' + tab + '">' + ic('plus') + 'New category</button>') + '</div>';
    } else {
      html += '<div class="cat-grid">' + list.map((c) => {
        const used = st.transactions.filter((t) => t.categoryId === c.id).length;
        const recUsed = st.recurring.filter((r) => r.categoryId === c.id).length;
        const b = budgets.find((x) => x.categoryId === c.id);
        return '<div class="card cat-card">'
          + '<span class="cat-card-ic" style="background:' + LF.hexA(c.color, .15) + '">' + esc(c.icon) + '</span>'
          + '<div class="cat-card-main"><h3>' + esc(c.name) + '</h3><div class="cat-card-meta">'
          + '<span>' + used + ' transaction' + (used === 1 ? '' : 's') + '</span>'
          + (b ? '<span class="badge brand">Budget ' + LF.money(b.amount, { decimals: 0 }) + '/' + (b.period === 'week' ? 'wk' : 'mo') + '</span>' : '')
          + (recUsed ? '<span class="badge">' + ic('repeat') + recUsed + '</span>' : '')
          + '</div></div>'
          + '<div class="cat-card-actions"><button type="button" class="icon-btn sm" data-action="open-category-edit" data-id="' + esc(c.id) + '" aria-label="Edit ' + esc(c.name) + '">' + ic('edit') + '</button>'
          + '<button type="button" class="icon-btn sm danger" data-action="delete-category" data-id="' + esc(c.id) + '" aria-label="Delete ' + esc(c.name) + '">' + ic('trash') + '</button></div></div>';
      }).join('') + '</div>';
    }
    return html;
  };
})();
