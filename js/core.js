/* ============================================================
   LedgerFlow — core helpers: state, money, dates, charts, UI
   ============================================================ */
(function () {
  'use strict';
  const LF = window.LF = window.LF || {};

  /* ---------- DOM + small utils ---------- */
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
  LF.$ = $; LF.$$ = $$;
  LF.esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  };
  LF.icon = function (name, cls) {
    return '<svg class="ic' + (cls ? ' ' + cls : '') + '" aria-hidden="true"><use href="#i-' + name + '"/></svg>';
  };
  LF.uid = function (prefix) {
    return (prefix || 'id') + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  };
  LF.clamp = (n, min, max) => Math.min(max, Math.max(min, n));
  LF.hexA = function (hex, alpha) {
    const m = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(String(hex || '').trim());
    if (!m) return 'rgba(15,143,107,' + alpha + ')';
    return 'rgba(' + parseInt(m[1], 16) + ',' + parseInt(m[2], 16) + ',' + parseInt(m[3], 16) + ',' + alpha + ')';
  };
  LF.hexToRgb = function (hex) {
    const m = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(String(hex || '').trim());
    if (!m) return [15, 143, 107];
    return [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)];
  };

  /* ---------- Dates (all stored as local YYYY-MM-DD) ---------- */
  const pad2 = (n) => String(n).padStart(2, '0');
  function toDateStr(d) { return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }
  function parseDate(s) {
    const p = String(s || '').split('-').map(Number);
    return new Date(p[0] || 1970, (p[1] || 1) - 1, p[2] || 1);
  }
  function todayStr() { return toDateStr(new Date()); }
  function addDaysStr(s, n) { const d = parseDate(s); d.setDate(d.getDate() + n); return toDateStr(d); }
  function daysInMonth(y, m) { return new Date(y, m + 1, 0).getDate(); }
  function addMonthsClamped(s, n, anchorDay) {
    const d = parseDate(s);
    const day = anchorDay || d.getDate();
    d.setDate(1);
    d.setMonth(d.getMonth() + n);
    d.setDate(Math.min(day, daysInMonth(d.getFullYear(), d.getMonth())));
    return toDateStr(d);
  }
  function addYearsClamped(s, n, anchorMonth, anchorDay) {
    const d = parseDate(s);
    const m = anchorMonth == null ? d.getMonth() : anchorMonth;
    const day = anchorDay || d.getDate();
    const y = d.getFullYear() + n;
    return toDateStr(new Date(y, m, Math.min(day, daysInMonth(y, m))));
  }
  function dayDiff(a, b) { // whole days from b to a
    return Math.round((parseDate(a) - parseDate(b)) / 86400000);
  }
  function isDateStr(s) { return /^\d{4}-\d{2}-\d{2}$/.test(String(s || '')); }
  function fmtDate(s, opts) {
    if (!isDateStr(s)) return String(s || '');
    const o = opts || {};
    const d = parseDate(s);
    const sameYear = d.getFullYear() === new Date().getFullYear();
    const opt = { month: o.month || 'short', day: 'numeric' };
    if ((o.year || !sameYear) && !o.noYear) opt.year = 'numeric';
    if (o.weekday) opt.weekday = 'short';
    if (o.long) opt.month = 'long';
    return new Intl.DateTimeFormat('en-US', opt).format(d);
  }
  function fmtWeekdayLong(d) { return new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'long', day: 'numeric' }).format(d || new Date()); }
  function relDayLabel(s) {
    const t = todayStr();
    if (s === t) return 'Today';
    if (s === addDaysStr(t, -1)) return 'Yesterday';
    const d = parseDate(s);
    const sameYear = d.getFullYear() === new Date().getFullYear();
    return new Intl.DateTimeFormat('en-US', sameYear ? { weekday: 'short', month: 'short', day: 'numeric' } : { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }).format(d);
  }
  LF.dates = { toDateStr, parseDate, todayStr, addDaysStr, addMonthsClamped, addYearsClamped, daysInMonth, dayDiff, isDateStr, fmtDate, fmtWeekdayLong, relDayLabel };

  /* ---------- State ---------- */
  LF.state = { transactions: [], accounts: [], categories: [], currencies: [], budgets: [], goals: [], recurring: [], settings: {} };
  LF.ui = { period: 'month', anchor: todayStr(), chartMode: 'expense', txLimit: 100 };
  LF.loadState = async function () {
    const [transactions, accounts, categories, currencies, budgets, goals, recurring, settings] = await Promise.all([
      LDB.getAll('transactions'), LDB.getAll('accounts'), LDB.getAll('categories'), LDB.getAll('currencies'),
      LDB.getAll('budgets'), LDB.getAll('goals'), LDB.getAll('recurring'), LDB.getSettings(),
    ]);
    LF.state.transactions = transactions || [];
    LF.state.accounts = accounts || [];
    LF.state.categories = categories || [];
    LF.state.currencies = currencies || [];
    LF.state.budgets = budgets || [];
    LF.state.goals = goals || [];
    LF.state.recurring = recurring || [];
    LF.state.settings = settings || {};
  };

  /* ---------- Currency + money ---------- */
  LF.baseCode = () => LF.state.settings.baseCurrency || 'USD';
  LF.cur = function (code) {
    return LF.state.currencies.find((c) => c.code === code) || { code: code || 'USD', name: code || 'USD', symbol: code || '$', rate: 1 };
  };
  LF.toBase = function (amount, currencyCode, _depth) {
    const n = Number(amount) || 0;
    const from = LF.cur(currencyCode || LF.baseCode());
    const base = LF.cur(LF.baseCode());
    const fromRate = Number(from.rate) > 0 ? Number(from.rate) : 1;
    const baseRate = Number(base.rate) > 0 ? Number(base.rate) : 1;
    return n / fromRate * baseRate;
  };
  LF.fmtNum = function (n, decimals) {
    const d = decimals == null ? 2 : decimals;
    return new Intl.NumberFormat('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }).format(Math.abs(Number(n) || 0));
  };
  LF.fmtMoney = function (amount, code, opts) {
    const o = opts || {};
    const c = LF.cur(code || LF.baseCode());
    const n = Number(amount) || 0;
    const abs = Math.abs(n);
    const neg = n < 0;
    let dec = o.decimals;
    if (dec == null) dec = (c.code === 'JPY' || c.code === 'KRW' || c.code === 'VND' || c.code === 'IDR' || c.code === 'CLP' || c.code === 'PYG' || c.code === 'UGX' || c.code === 'TZS' || c.code === 'XOF' || c.code === 'XAF' || c.code === 'KMF' || c.code === 'ISK' || c.code === 'HUF' || c.code === 'COP' || c.code === 'LBP' || c.code === 'IRR' || c.code === 'SLL') ? 0 : 2;
    let sign = '';
    if (neg) sign = '\u2212'; else if (o.sign && n > 0) sign = '+';
    const sym = c.symbol || c.code;
    const body = LF.fmtNum(abs, dec);
    const symbol = o.noSymbol ? '' : sym;
    if (o.signOnly && !neg && !o.sign) return symbol + body;
    return sign + symbol + (symbol ? (symbol.length > 2 && /[A-Za-z]$/.test(symbol) ? ' ' : '') : '') + body;
  };
  LF.money = function (amount, opts) { return LF.fmtMoney(amount, LF.baseCode(), opts); };
  LF.moneyIn = function (amount, code, opts) { return LF.fmtMoney(amount, code, opts); };
  LF.txBaseAmount = function (tx) {
    if (tx.type === 'transfer') return 0;
    const acc = LF.account(tx.accountId);
    return LF.toBase(tx.amount, acc ? acc.currency : LF.baseCode());
  };
  LF.fmtPercent = function (p) { return Math.round((Number(p) || 0) * 100) + '%'; };

  /* ---------- Entity lookups ---------- */
  LF.category = (id) => LF.state.categories.find((c) => c.id === id) || null;
  LF.account = (id) => LF.state.accounts.find((a) => a.id === id) || null;
  LF.catOrFallback = function (id, type) {
    return LF.category(id) || (type === 'income'
      ? { id: '', name: 'Income', icon: '💰', color: '#10b981' }
      : { id: '', name: 'Uncategorized', icon: '🧾', color: '#64748b' });
  };

  /* ---------- Account balances & summaries ---------- */
  LF.accountBalance = function (accountId) {
    const acc = LF.account(accountId);
    if (!acc) return 0;
    let bal = Number(acc.openingBalance) || 0;
    for (const t of LF.state.transactions) {
      if (t.type === 'income' && t.accountId === accountId) bal += Number(t.amount) || 0;
      else if (t.type === 'expense' && t.accountId === accountId) bal -= Number(t.amount) || 0;
      else if (t.type === 'transfer') {
        if (t.accountId === accountId) bal -= Number(t.amount) || 0;
        if (t.toAccountId === accountId) bal += Number(t.toAmount != null ? t.toAmount : t.amount) || 0;
      }
    }
    return Math.round(bal * 100) / 100;
  };
  LF.accountTxCount = function (accountId) {
    return LF.state.transactions.filter((t) => t.accountId === accountId || t.toAccountId === accountId).length;
  };
  LF.netWorth = function () {
    return LF.state.accounts.reduce((sum, a) => sum + LF.toBase(LF.accountBalance(a.id), a.currency), 0);
  };
  LF.summarize = function (txs) {
    let income = 0, expense = 0, count = 0;
    for (const t of txs) {
      if (t.type === 'expense') { expense += LF.txBaseAmount(t); count++; }
      else if (t.type === 'income') { income += LF.txBaseAmount(t); count++; }
      else count++;
    }
    return { income, expense, net: income - expense, count };
  };

  /* ---------- Periods ---------- */
  LF.periodRange = function (type, anchorStr) {
    const s = LF.state.settings;
    const anchor = anchorStr || todayStr();
    if (type === 'day') return { start: anchor, end: anchor };
    if (type === 'week') {
      const fdw = Number.isInteger(Number(s.firstDayOfWeek)) ? Number(s.firstDayOfWeek) : 1;
      const dow = parseDate(anchor).getDay();
      const diff = (dow - fdw + 7) % 7;
      const start = addDaysStr(anchor, -diff);
      return { start, end: addDaysStr(start, 6) };
    }
    if (type === 'month') {
      const fdm = LF.clamp(parseInt(s.firstDayOfMonth, 10) || 1, 1, 28);
      const d = parseDate(anchor);
      const y = d.getFullYear(), m = d.getMonth();
      let start;
      if (d.getDate() >= fdm) start = toDateStr(new Date(y, m, fdm));
      else start = toDateStr(new Date(y, m - 1, fdm));
      const end = addDaysStr(addMonthsClamped(start, 1, fdm), -1);
      return { start, end };
    }
    if (type === 'year') {
      const y = parseDate(anchor).getFullYear();
      return { start: y + '-01-01', end: y + '-12-31' };
    }
    return { start: null, end: null };
  };
  LF.shiftAnchor = function (type, anchorStr, dir) {
    const d = dir < 0 ? -1 : 1;
    if (type === 'day') return addDaysStr(anchorStr, d);
    if (type === 'week') return addDaysStr(anchorStr, 7 * d);
    if (type === 'month') { const day = parseDate(anchorStr).getDate(); return addMonthsClamped(anchorStr, d, day); }
    if (type === 'year') { const day = parseDate(anchorStr).getDate(); return addYearsClamped(anchorStr, d, parseDate(anchorStr).getMonth(), day); }
    return anchorStr;
  };
  LF.prevRange = function (type, range) {
    if (!range || !range.start) return null;
    if (type === 'day') return { start: addDaysStr(range.start, -1), end: addDaysStr(range.start, -1) };
    if (type === 'week') return { start: addDaysStr(range.start, -7), end: addDaysStr(range.end, -7) };
    if (type === 'month') return LF.periodRange('month', addDaysStr(range.start, -1));
    if (type === 'year') {
      const y = parseDate(range.start).getFullYear();
      return { start: (y - 1) + '-01-01', end: (y - 1) + '-12-31' };
    }
    return null;
  };
  LF.inRange = function (dateStr, range) {
    if (!range || !range.start) return true;
    return dateStr >= range.start && dateStr <= range.end;
  };
  LF.periodTxs = function (range) {
    return LF.state.transactions.filter((t) => LF.inRange(t.date, range));
  };
  LF.periodLabel = function (type, range) {
    const t = todayStr();
    if (type === 'all' || !range.start) return 'All time';
    if (type === 'day') {
      if (range.start === t) return 'Today';
      return fmtDate(range.start, { weekday: true, year: true });
    }
    if (type === 'week') {
      const a = parseDate(range.start), b = parseDate(range.end);
      const sameMonth = a.getMonth() === b.getMonth() && a.getFullYear() === b.getFullYear();
      const optA = sameMonth ? { month: 'short', day: 'numeric' } : { month: 'short', day: 'numeric' };
      const optB = { month: 'short', day: 'numeric', year: 'numeric' };
      const fmtA = new Intl.DateTimeFormat('en-US', optA).format(a);
      const fmtB = new Intl.DateTimeFormat('en-US', range.end === t ? { month: 'short', day: 'numeric' } : optB).format(b);
      return fmtA + ' – ' + fmtB;
    }
    if (type === 'month') {
      const fdm = LF.clamp(parseInt(LF.state.settings.firstDayOfMonth, 10) || 1, 1, 28);
      if (fdm === 1) return new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric' }).format(parseDate(range.start));
      return fmtDate(range.start, { noYear: true }) + ' – ' + fmtDate(range.end, { month: 'short', day: 'numeric', year: true });
    }
    if (type === 'year') return String(parseDate(range.start).getFullYear());
    return '';
  };
  LF.periodUnitLabel = function (type) {
    return { day: 'vs previous day', week: 'vs previous week', month: 'vs previous period', year: 'vs previous year', all: '' }[type] || '';
  };

  /* ---------- Recurring math ---------- */
  LF.nextDateFor = function (rec, fromStr) {
    const interval = Math.max(1, parseInt(rec.interval, 10) || 1);
    const start = rec.startDate || fromStr;
    const anchorDay = rec.anchorDay || parseDate(start).getDate();
    const anchorMonth = rec.anchorMonth == null ? parseDate(start).getMonth() : rec.anchorMonth;
    if (rec.frequency === 'daily') return addDaysStr(fromStr, 1);
    if (rec.frequency === 'weekly') return addDaysStr(fromStr, 7);
    if (rec.frequency === 'monthly') return addMonthsClamped(fromStr, 1, anchorDay);
    if (rec.frequency === 'yearly') return addYearsClamped(fromStr, 1, anchorMonth, anchorDay);
    if (rec.frequency === 'custom') {
      if (rec.unit === 'week') return addDaysStr(fromStr, 7 * interval);
      if (rec.unit === 'month') return addMonthsClamped(fromStr, interval, anchorDay);
      return addDaysStr(fromStr, Math.max(1, interval));
    }
    return null;
  };
  LF.labelRecurring = function (rec) {
    const n = Math.max(1, parseInt(rec.interval, 10) || 1);
    if (rec.frequency === 'daily') return 'Every day';
    if (rec.frequency === 'weekly') return 'Every week';
    if (rec.frequency === 'monthly') return 'Every month';
    if (rec.frequency === 'yearly') return 'Every year';
    if (rec.frequency === 'custom') {
      const unit = rec.unit || 'day';
      if (n === 1) return unit === 'day' ? 'Every day' : unit === 'week' ? 'Every week' : 'Every month';
      return 'Every ' + n + ' ' + unit + 's';
    }
    return 'Repeats';
  };
  LF.processRecurring = async function () {
    const today = todayStr();
    const st = LF.state;
    const seen = new Set(st.transactions.map((t) => t.id));
    const newTxs = [];
    const changed = [];
    for (const rec of st.recurring) {
      if (rec.paused || !rec.nextDate || !isDateStr(rec.nextDate)) continue;
      let guard = 0;
      let moved = false;
      while (rec.nextDate && rec.nextDate <= today && guard < 400) {
        const d = rec.nextDate;
        const txId = rec.id + ':' + d;
        if (!seen.has(txId)) {
          seen.add(txId);
          const amt = Number(rec.amount) || 0;
          const row = {
            id: txId, type: rec.type, amount: amt, accountId: rec.accountId,
            categoryId: rec.categoryId || null, date: d, note: rec.note || '',
            recurringId: rec.id, auto: true, createdAt: Date.now(),
          };
          if (rec.type === 'transfer') {
            row.toAccountId = rec.toAccountId || null;
            const fromAcc = LF.account(rec.accountId), toAcc = LF.account(rec.toAccountId);
            if (fromAcc && toAcc) {
              const rFrom = Number(LF.cur(fromAcc.currency).rate) || 1;
              const rTo = Number(LF.cur(toAcc.currency).rate) || 1;
              row.toAmount = Math.round((amt * rTo / rFrom + Number.EPSILON) * 100) / 100;
            } else row.toAmount = amt;
          }
          newTxs.push(row);
        }
        const next = LF.nextDateFor(rec, d);
        if (!next || next <= d) break;
        rec.nextDate = next;
        moved = true;
        guard++;
      }
      if (moved) changed.push(rec);
    }
    if (newTxs.length) {
      await LDB.putMany('transactions', newTxs);
      st.transactions.push.apply(st.transactions, newTxs);
    }
    if (changed.length) await LDB.putMany('recurring', changed);
    return newTxs.length;
  };

  /* ---------- Budget helpers ---------- */
  LF.budgetInfo = function (budget, today) {
    const t = today || todayStr();
    const type = budget.period === 'week' ? 'week' : 'month';
    const range = LF.periodRange(type, t);
    const spent = LF.state.transactions.reduce((sum, tx) => {
      if (tx.type !== 'expense' || !LF.inRange(tx.date, range)) return sum;
      if (budget.kind === 'category' && tx.categoryId !== budget.categoryId) return sum;
      return sum + LF.txBaseAmount(tx);
    }, 0);
    const amount = Math.max(0, Number(budget.amount) || 0);
    const pct = amount > 0 ? spent / amount : 0;
    const remaining = amount - spent;
    const daysLeft = Math.max(0, dayDiff(range.end, t) + 1);
    return { range, spent, amount, pct, remaining, over: remaining < -0.004, daysLeft, daily: daysLeft > 0 ? remaining / daysLeft : remaining, label: LF.periodLabel(type, range) };
  };
  LF.primaryBudget = function () {
    const overall = LF.state.budgets.filter((b) => b.kind === 'overall');
    return overall.find((b) => b.period === 'month') || overall.find((b) => b.period === 'week') || null;
  };
  LF.statusFor = function (pct) { return pct > 1 ? 'over' : pct >= 0.85 ? 'warn' : 'ok'; };

  /* ---------- Charts (hand-built SVG, no libraries) ---------- */
  LF.donutSVG = function (items, opts) {
    const o = opts || {};
    const size = o.size || 204;
    const thickness = o.thickness || 26;
    const c = size / 2;
    const r = (size - thickness) / 2 - 2;
    const C = 2 * Math.PI * r;
    const positive = (items || []).filter((i) => Number(i.value) > 0);
    const total = positive.reduce((s, i) => s + Number(i.value), 0);
    let svg = '<svg viewBox="0 0 ' + size + ' ' + size + '" role="img" aria-label="' + LF.esc(o.label || 'Breakdown chart') + '">';
    svg += '<circle cx="' + c + '" cy="' + c + '" r="' + r + '" fill="none" stroke="var(--surface-3)" stroke-width="' + thickness + '"/>';
    if (total > 0) {
      const gap = positive.length > 1 ? Math.min(thickness * 0.55, C * 0.012) : 0;
      let offset = 0;
      positive.forEach((item) => {
        const len = (Number(item.value) / total) * C;
        const drawn = Math.max(0, len - (positive.length > 1 ? gap : 0));
        if (drawn > 0.3) {
          svg += '<circle cx="' + c + '" cy="' + c + '" r="' + r + '" fill="none" stroke="' + LF.esc(item.color || '#0f8f6b') + '" stroke-width="' + thickness + '"'
            + ' stroke-dasharray="' + drawn.toFixed(2) + ' ' + (C - drawn).toFixed(2) + '" stroke-dashoffset="' + (-offset).toFixed(2) + '"'
            + ' stroke-linecap="' + (positive.length > 1 ? 'butt' : 'round') + '" transform="rotate(-90 ' + c + ' ' + c + ')">'
            + '<title>' + LF.esc((item.label || '') + ': ' + Math.round((Number(item.value) / total) * 100) + '%') + '</title></circle>';
        }
        offset += len;
      });
    }
    svg += '</svg>';
    return svg;
  };
  LF.ringHTML = function (pct, opts) {
    const o = opts || {};
    const w = o.width || 104;
    const sw = o.strokeWidth || 8.5;
    const p = Math.max(0, Number(pct) || 0);
    const C = 2 * Math.PI * 44;
    const offset = C * (1 - Math.min(1, p));
    const status = p > 1 ? ' over' : (o.warnAt && p >= o.warnAt ? ' warn' : '');
    return '<div class="ring-wrap' + status + '" style="width:' + w + 'px;height:' + w + 'px">'
      + '<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="44" stroke-width="' + sw + '"/>'
      + '<circle class="val" cx="50" cy="50" r="44" stroke-width="' + sw + '" stroke-dasharray="' + C.toFixed(2) + '" stroke-dashoffset="' + offset.toFixed(2) + '"/></svg>'
      + '<div class="ring-center">' + (o.center || '') + '</div></div>';
  };
  LF.cfBarsHTML = function (months) {
    const max = Math.max(1, ...months.map((m) => Math.max(m.income, m.expense)));
    return months.map((m) => {
      const hi = Math.max(3, Math.round((m.income / max) * 100));
      const he = Math.max(3, Math.round((m.expense / max) * 100));
      const title = m.label + ' — Income ' + LF.money(m.income) + ', Expenses ' + LF.money(m.expense);
      return '<div class="cf-group" title="' + LF.esc(title) + '"><div class="cf-cols">'
        + '<span class="cf-bar in" style="height:' + (m.income > 0 ? hi : 0) + '%"></span>'
        + '<span class="cf-bar out" style="height:' + (m.expense > 0 ? he : 0) + '%"></span>'
        + '</div><span class="cf-label">' + LF.esc(m.label) + '</span></div>';
    }).join('');
  };
  LF.cashflowMonths = function (count) {
    const n = count || 6;
    const out = [];
    const now = new Date();
    for (let i = n - 1; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const start = toDateStr(new Date(d.getFullYear(), d.getMonth(), 1));
      const end = toDateStr(new Date(d.getFullYear(), d.getMonth() + 1, 0));
      const txs = LF.state.transactions.filter((t) => t.date >= start && t.date <= end);
      const s = LF.summarize(txs);
      out.push({ label: new Intl.DateTimeFormat('en-US', { month: 'short' }).format(d), income: s.income, expense: s.expense });
    }
    return out;
  };

  /* ---------- Theme ---------- */
  LF.applyTheme = function () {
    const pref = LF.state.settings.theme || 'system';
    const dark = pref === 'dark' || (pref === 'system' && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    try { localStorage.setItem('lf_theme', pref); } catch (e) {}
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', dark ? '#0a110e' : '#f5f5ef');
  };
  LF.saveSetting = async function (key, value) {
    LF.state.settings[key] = value;
    await LDB.setSetting(key, value);
    if (key === 'theme') LF.applyTheme();
  };

  /* ---------- Toasts, modals, confirms ---------- */
  LF.toast = function (message, type, icon) {
    const root = document.getElementById('toast-root');
    if (!root) return;
    const el = document.createElement('div');
    el.className = 'toast ' + (type || '');
    const ic = icon || (type === 'error' ? 'x' : type === 'success' ? 'check' : 'info');
    el.innerHTML = LF.icon(ic) + '<span>' + LF.esc(message) + '</span>';
    root.appendChild(el);
    setTimeout(() => { el.classList.add('leaving'); setTimeout(() => el.remove(), 220); }, 2600);
  };

  LF.modalStack = [];
  LF.openModal = function (html, opts) {
    const o = opts || {};
    const layer = document.createElement('div');
    layer.className = 'modal-layer';
    layer.innerHTML = '<div class="modal-backdrop" data-action="modal-backdrop"></div>'
      + '<div class="modal-panel ' + (o.panelClass || '') + '" role="dialog" aria-modal="true" aria-label="' + LF.esc(o.label || 'Dialog') + '">' + html + '</div>';
    if (o.onConfirm) layer._onConfirm = o.onConfirm;
    if (o.onDismiss) layer._onDismiss = o.onDismiss;
    document.getElementById('modal-root').appendChild(layer);
    LF.modalStack.push(layer);
    document.body.classList.add('modal-open');
    setTimeout(() => {
      if (!document.body.contains(layer)) return;
      let target = layer.querySelector('[autofocus]');
      if (!target && !layer.querySelector('.tx-modal-panel')) {
        target = layer.querySelector('.modal-body input:not([type="hidden"]):not([disabled]):not([type="checkbox"]):not([type="radio"]), .modal-body select:not([disabled]), .modal-body textarea:not([disabled])');
      }
      if (target) { try { target.focus({ preventScroll: true }); } catch (e) {} }
    }, 40);
    return layer;
  };
  LF.closeModal = function () {
    const layer = LF.modalStack.pop();
    if (!layer) return;
    layer.remove();
    if (!LF.modalStack.length) document.body.classList.remove('modal-open');
  };
  LF.closeAllModals = function () {
    while (LF.modalStack.length) LF.closeModal();
  };
  LF.headHTML = function (title, sub, extra) {
    return '<div class="modal-head"><div><h2>' + LF.esc(title) + '</h2>' + (sub ? '<p class="modal-sub">' + LF.esc(sub) + '</p>' : '') + '</div>'
      + '<button type="button" class="icon-btn modal-close" data-action="modal-close" aria-label="Close">' + LF.icon('x') + '</button></div>' + (extra || '');
  };
  LF.confirm = function (opts) {
    const o = opts || {};
    const html = LF.headHTML(o.title || 'Are you sure?')
      + '<div class="modal-body">'
      + '<div class="confirm-ic ' + (o.danger ? 'danger' : 'brand') + '">' + LF.icon(o.icon || (o.danger ? 'trash' : 'info')) + '</div>'
      + '<p class="modal-text">' + (o.message || '') + '</p></div>'
      + '<div class="modal-foot"><button type="button" class="btn btn-plain" data-action="modal-close">' + LF.esc(o.cancelLabel || 'Cancel') + '</button>'
      + '<button type="button" class="btn ' + (o.danger ? 'btn-danger' : 'btn-primary') + '" data-action="confirm-ok">' + LF.esc(o.confirmLabel || 'Confirm') + '</button></div>';
    return LF.openModal(html, { panelClass: 'modal-sm', label: o.title || 'Confirm', onConfirm: o.onConfirm });
  };

  /* ---------- Small view partials ---------- */
  LF.tile = function (icon, color, cls) {
    return '<span class="' + (cls || 'mini-tile') + '" style="background:' + LF.hexA(color, 0.15) + ';color:' + color + '">' + LF.esc(icon) + '</span>';
  };
  LF.catTile = function (cat, cls) {
    const c = cat || { icon: '🧾', color: '#64748b' };
    return LF.tile(c.icon, c.color, cls || 'tx-ic');
  };
  LF.acctTile = function (acc, cls) {
    const c = acc ? acc.color : '#64748b';
    return LF.tile(acc ? acc.icon : '💳', c, cls || 'mini-tile');
  };
  LF.emptyState = function (icon, title, text, actionHtml) {
    return '<div class="empty"><span class="empty-ic">' + LF.icon(icon) + '</span><h4>' + LF.esc(title) + '</h4><p>' + LF.esc(text) + '</p>' + (actionHtml || '') + '</div>';
  };
  LF.greeting = function () {
    const h = new Date().getHours();
    return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
  };
})();
