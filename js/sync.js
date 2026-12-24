// ============================ LedgerFlow — Sync / Export-Import ============================
window.sync = {
  // Export everything to a single JSON blob
  async exportJSON() {
    const data = {};
    for (const store of ['transactions', 'accounts', 'categories', 'currencies', 'budgets', 'recurring', 'goals', 'settings']) {
      data[store] = await window.ldb.getAll(store);
    }
    data.exportedAt = new Date().toISOString();
    data.version = '1.0.0';
    return data;
  },

  async exportCSV() {
    const txs = await window.ldb.getAll('transactions');
    const accounts = await window.ldb.getAll('accounts');
    const categories = await window.ldb.getAll('categories');
    const accMap = new Map(accounts.map(a => [a.id, a.name]));
    const catMap = new Map(categories.map(c => [c.id, c.name]));

    const rows = [];
    rows.push(['id','type','amount','currency','account','category','note','date','createdAt']);
    for (const t of txs) {
      rows.push([
        t.id, t.type, t.amount, t.currency || '',
        accMap.get(t.accountId) || '', catMap.get(t.categoryId) || '',
        (t.note || '').replace(/"/g, '""'), t.date, t.createdAt
      ]);
    }
    // Build CSV
    return rows.map(r => r.map(v => String(v).includes(',') || String(v).includes('"') || String(v).includes('\n') ? `"${String(v).replace(/"/g,'""')}"` : v).join(',')).join('\n');
  },

  triggerDownload(filename, content, type) {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename; a.style.display = 'none';
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    URL.revokeObjectURL(url);
  },

  async importJSON(file) {
    const text = await file.text();
    const data = JSON.parse(text);
    // Clear and re-import each store
    for (const store of ['transactions', 'accounts', 'categories', 'currencies', 'budgets', 'recurring', 'goals', 'settings']) {
      if (data[store]) {
        await window.ldb.clearStore(store);
        for (const item of data[store]) await window.ldb.put(store, item);
      }
    }
    return { stores: Object.keys(data).filter(k => data[k]), count: data.transactions ? data.transactions.length : 0 };
  },

  async importCSV(file) {
    const text = await file.text();
    const lines = text.split(/\r?\n/).filter(l => l.trim());
    if (lines.length < 2) throw new Error('CSV appears empty');
    const header = lines[0].split(',').map(h => h.replace(/^"|"$/g, '').trim());
    const txs = [];
    for (let i = 1; i < lines.length; i++) {
      // naive split; good enough for our own export format
      const vals = this._parseCSVLine(lines[i]);
      const obj = {};
      header.forEach((h, idx) => { obj[h] = vals[idx] || ''; });
      txs.push(obj);
    }
    // Normalize into transaction records
    const categories = await window.ldb.getAll('categories');
    const accounts = await window.ldb.getAll('accounts');
    const catByName = new Map(categories.map(c => [c.name.toLowerCase(), c.id]));
    const accByName = new Map(accounts.map(a => [a.name.toLowerCase(), a.id]));
    const defaultCat = categories.find(c => c.type === 'expense');
    const defaultAcc = accounts[0];

    const now = new Date().toISOString();
    for (const o of txs) {
      const type = (o.type || 'expense').toLowerCase();
      const catName = (o.category || '').toLowerCase();
      const accName = (o.account || '').toLowerCase();
      await window.ldb.put('transactions', {
        type,
        amount: o.amount || '0',
        currency: o.currency || 'USD',
        accountId: accByName.get(accName) || defaultAcc.id,
        categoryId: catByName.get(catName) || defaultCat.id,
        note: o.note || '',
        date: o.date || new Date().toISOString().slice(0,10),
        createdAt: now,
        updatedAt: now,
        recurringId: null,
        isRecurringInstance: false,
      });
    }
    return { count: txs.length };
  },

  _parseCSVLine(line) {
    const out = []; let cur = ''; let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (inQuotes) {
        if (ch === '"') {
          if (i + 1 < line.length && line[i+1] === '"') { cur += '"'; i++; }
          else inQuotes = false;
        } else cur += ch;
      } else {
        if (ch === '"') inQuotes = true;
        else if (ch === ',') { out.push(cur); cur = ''; }
        else cur += ch;
      }
    }
    out.push(cur);
    return out;
  }
};
