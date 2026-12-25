/* ============================================================
   LedgerFlow — realistic sample dataset (three months of activity)
   ============================================================ */
(function () {
  'use strict';
  const LF = window.LF;
  const D = LF.dates;
  const pad2 = (n) => String(n).padStart(2, '0');
  const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

  const SAMPLE_GOALS = [
    { name: 'Emergency fund', icon: '🛡️', color: '#0f8f6b', target: 5000, saved: 2350, days: null },
    { name: 'Japan trip', icon: '✈️', color: '#3b82f6', target: 3200, saved: 1180, days: 84 },
    { name: 'New laptop', icon: '💻', color: '#8b5cf6', target: 1400, saved: 1400, days: null },
  ];

  function buildTransactions(now, accts, cat) {
    let seed = 987654321;
    const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
    const pick = (arr) => arr[Math.floor(rnd() * arr.length)];
    const between = (a, b) => a + rnd() * (b - a);
    const txs = [];
    let seq = 0;
    const add = (type, amount, date, catObj, account, note, extra) => {
      if (!account) return;
      txs.push(Object.assign({
        id: LF.uid('tx'), type, amount: round2(amount), accountId: account.id,
        categoryId: type === 'transfer' ? null : (catObj ? catObj.id : null),
        date, note: note || '', sample: true, createdAt: Date.now() + (seq++),
      }, extra || {}));
    };

    for (let m = -5; m <= 0; m++) {
      const monthDate = new Date(now.getFullYear(), now.getMonth() + m, 1);
      const y = monthDate.getFullYear(), mo = monthDate.getMonth();
      const dim = new Date(y, mo + 1, 0).getDate();
      const maxDay = m === 0 ? Math.min(dim, now.getDate()) : dim;
      const progress = maxDay / dim;
      const ds = (d) => y + '-' + pad2(mo + 1) + '-' + pad2(Math.max(1, Math.min(maxDay, d)));
      const randDay = () => 1 + Math.floor(rnd() * maxDay);
      const isPast = m < 0;

      /* Income */
      add('income', 4200, ds(1), cat.salary, accts.card, 'Monthly salary');
      if (isPast || maxDay >= 15) add('income', between(280, 640), ds(15), cat.freelance, accts.card, pick(['Logo & brand project', 'Website tweaks', 'Consulting call']));

      /* Fixed bills */
      add('expense', 1350, ds(2), cat.house, accts.card, 'Apartment rent');
      add('expense', between(52, 86), ds(6), cat.bills, accts.card, pick(['Electricity bill', 'Water & waste bill', 'Gas bill']));
      add('expense', 39, ds(9), cat.communications, accts.card, 'Phone & internet');
      add('expense', 29, ds(5), cat.leisure, accts.card, 'Gym membership');

      /* Transfers */
      add('transfer', 500, ds(3), null, accts.card, 'Monthly savings', { toAccountId: accts.savings.id, toAmount: 500 });
      if (isPast || maxDay >= 16) add('transfer', 60, ds(16), null, accts.card, 'ATM withdrawal', { toAccountId: accts.cash.id, toAmount: 60 });

      /* Groceries */
      let n = Math.max(2, Math.round(7 * progress));
      for (let i = 0; i < n; i++) add('expense', between(22, 92), ds(randDay()), cat.groceries, accts.card, pick(['Weekly shop', 'Supermarket run', 'Farmers market', 'Corner store']));

      /* Food & dining */
      n = Math.max(2, Math.round(11 * progress));
      for (let i = 0; i < n; i++) add('expense', between(6.5, 36), ds(randDay()), cat.food, rnd() < 0.45 ? accts.cash : accts.card, pick(['Morning coffee', 'Lunch out', 'Dinner with friends', 'Bakery', 'Takeaway noodles', 'Food truck']));

      /* Transport */
      n = Math.max(2, Math.round(6 * progress));
      for (let i = 0; i < n; i++) add('expense', between(2.4, 26), ds(randDay()), cat.transport, rnd() < 0.5 ? accts.cash : accts.card, pick(['Bus fare', 'Uber ride', 'Fuel top-up', 'Train ticket', 'Parking']));

      /* Entertainment */
      n = Math.max(1, Math.round(3 * progress));
      for (let i = 0; i < n; i++) add('expense', between(9, 34), ds(randDay()), cat.entertainment, accts.card, pick(['Cinema tickets', 'Game rental', 'Concert ticket', 'Streaming movie']));

      /* Leisure */
      n = Math.max(1, Math.round(2 * progress));
      for (let i = 0; i < n; i++) add('expense', between(11, 44), ds(randDay()), cat.leisure, accts.card, pick(['Bowling night', 'Museum entry', 'Board game', 'Swimming pool']));

      /* Occasional */
      if (isPast || maxDay >= 14) add('expense', between(11, 38), ds(14), cat.health, accts.card, 'Pharmacy');
      if (isPast || maxDay >= 20) add('expense', between(24, 78), ds(20), cat.clothing, accts.card, pick(['T-shirt', 'Sneakers', 'Jeans', 'Jacket']));
    }
    return txs;
  }

  LF.loadSample = async function () {
    const st = LF.state;
    if (st.transactions.some((t) => t.sample)) { LF.toast('Sample data is already loaded', 'info'); return false; }
    if (st.transactions.length > 0) { LF.toast('Sample data needs an empty ledger. Erase your data first to load it.', 'info'); return false; }
    if (!st.accounts.length) { LF.toast('Add an account first, then load sample data', 'error'); return false; }

    const now = new Date();
    const findAcc = (id, names, fallback) => st.accounts.find((a) => a.id === id)
      || st.accounts.find((a) => names.indexOf(String(a.name || '').toLowerCase()) !== -1)
      || st.accounts[fallback] || st.accounts[0];
    const cash = findAcc('acc_cash', ['cash'], 0);
    const card = findAcc('acc_card', ['card', 'bank', 'checking'], 1);
    const savings = findAcc('acc_savings', ['savings'], 2);

    const fx = (type, id, name, fallbackName) => LF.category(id)
      || st.categories.find((c) => c.type === type && String(c.name || '').toLowerCase() === fallbackName.toLowerCase())
      || st.categories.find((c) => c.type === type)
      || st.categories.find((c) => c.id === id)
      || null;
    const cat = {
      salary: fx('income', 'c_salary', 'Salary'), freelance: fx('income', 'c_freelance', 'Freelance'),
      house: fx('expense', 'c_house', 'House'), bills: fx('expense', 'c_bills', 'Bills & Utilities'),
      communications: fx('expense', 'c_communications', 'Communications'), groceries: fx('expense', 'c_groceries', 'Groceries'),
      food: fx('expense', 'c_food', 'Food & Dining'), transport: fx('expense', 'c_transport', 'Transport'),
      entertainment: fx('expense', 'c_entertainment', 'Entertainment'), leisure: fx('expense', 'c_leisure', 'Leisure'),
      health: fx('expense', 'c_health', 'Health'), clothing: fx('expense', 'c_clothing', 'Clothing'),
    };

    try {
      /* Opening balances so the demo starts from a sensible place */
      const setOpen = async (acc, bal) => { if (!acc) return; acc.openingBalance = bal; await LDB.put('accounts', acc); };
      await setOpen(cash, 900);
      if (card && card !== cash) await setOpen(card, 0);
      if (savings && savings !== card && savings !== cash) await setOpen(savings, 3600);

      /* Transactions */
      const txs = buildTransactions(now, { cash, card, savings }, cat);
      await LDB.putMany('transactions', txs);
      st.transactions.push.apply(st.transactions, txs);

      /* Budgets */
      const ensureBudget = async (kind, categoryId, amount, period) => {
        const exists = st.budgets.some((b) => b.kind === kind && b.period === period && (kind === 'overall' || b.categoryId === categoryId));
        if (exists) return;
        const b = { id: LF.uid('b'), kind, categoryId: kind === 'category' ? categoryId : null, amount, period, createdAt: Date.now() };
        await LDB.put('budgets', b);
        st.budgets.push(b);
      };
      await ensureBudget('overall', null, 2600, 'month');
      if (cat.food) await ensureBudget('category', cat.food.id, 240, 'month');
      if (cat.groceries) await ensureBudget('category', cat.groceries.id, 520, 'month');
      if (cat.transport) await ensureBudget('category', cat.transport.id, 140, 'month');
      if (cat.entertainment) await ensureBudget('category', cat.entertainment.id, 90, 'month');

      /* Goals */
      for (const g of SAMPLE_GOALS) {
        if (st.goals.some((x) => x.name === g.name)) continue;
        const goal = {
          id: LF.uid('goal'), name: g.name, target: g.target, saved: g.saved,
          targetDate: g.days ? D.addDaysStr(D.todayStr(), g.days) : null,
          icon: g.icon, color: g.color, createdAt: Date.now(),
        };
        await LDB.put('goals', goal);
        st.goals.push(goal);
      }

      /* Recurring schedules (next occurrence strictly in the future) */
      const todayDay = now.getDate();
      const nextMonthly = (day) => {
        let y = now.getFullYear(), mo = now.getMonth();
        if (todayDay >= day) { mo++; if (mo > 11) { mo = 0; y++; } }
        const dd = Math.min(day, new Date(y, mo + 1, 0).getDate());
        return y + '-' + pad2(mo + 1) + '-' + pad2(dd);
      };
      const recDefs = [
        { key: 'salary', type: 'income', amount: 4200, cat: cat.salary, note: 'Monthly salary', day: 1 },
        { key: 'rent', type: 'expense', amount: 1350, cat: cat.house, note: 'Apartment rent', day: 2 },
        { key: 'gym', type: 'expense', amount: 29, cat: cat.leisure, note: 'Gym membership', day: 5 },
        { key: 'internet', type: 'expense', amount: 39, cat: cat.communications, note: 'Phone & internet', day: 8 },
        { key: 'netflix', type: 'expense', amount: 15.99, cat: cat.entertainment, note: 'Netflix', day: 12 },
        { key: 'spotify', type: 'expense', amount: 10.99, cat: cat.entertainment, note: 'Spotify', day: 18 },
      ];
      for (const def of recDefs) {
        const id = 'rec_sample_' + def.key;
        if (st.recurring.some((r) => r.id === id) || !card || !def.cat) continue;
        const nd = nextMonthly(def.day);
        const parsed = D.parseDate(nd);
        const rec = {
          id, type: def.type, amount: def.amount, accountId: card.id, toAccountId: null,
          categoryId: def.cat.id, note: def.note, frequency: 'monthly', interval: 1, unit: null,
          startDate: nd, anchorDay: def.day, anchorMonth: parsed.getMonth(), nextDate: nd,
          paused: false, createdAt: Date.now(),
        };
        await LDB.put('recurring', rec);
        st.recurring.push(rec);
      }
      return true;
    } catch (err) {
      console.error('Sample data failed', err);
      LF.toast('Could not load the sample data', 'error');
      return false;
    }
  };
})();
