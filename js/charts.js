// ============================ LedgerFlow — Charts ============================
let donutChart = null;

function fmtCurrency(amount, currency) {
  const sym = {
    'USD': '$', 'EUR': '€', 'GBP': '£', 'JPY': '¥', 'CAD': 'C$',
    'AUD': 'A$', 'CHF': 'Fr', 'CNY': '¥', 'INR': '₹'
  }[currency] || currency;
  const n = Math.abs(parseFloat(amount || 0));
  // Japanese Yen etc. typically no decimals
  const noDecimal = ['JPY', 'KRW', 'VND', 'IDR'].includes(currency);
  return `${sym}${n.toLocaleString(undefined, { minimumFractionDigits: noDecimal ? 0 : 2, maximumFractionDigits: noDecimal ? 0 : 2 })}`;
}

function fmtAmount(amount, currency) {
  return fmtCurrency(amount, currency);
}

async function renderDonut(transactions, accounts, categories, periodStart, periodEnd) {
  const ctx = document.getElementById('donutChart').getContext('2d');

  // Guard: if Chart.js didn't load, skip chart rendering gracefully
  if (typeof Chart === 'undefined') {
    document.getElementById('center-total').textContent = '–';
    document.getElementById('center-label').textContent = 'chart unavailable';
    return { totalExpense: 0, totalIncome: 0, net: 0 };
  }

  // Sum expenses by category within period
  const expenseByCat = {};
  let totalExpense = 0;
  let totalIncome = 0;

  for (const t of transactions) {
    const d = new Date(t.date);
    if (d < periodStart || d > periodEnd) continue;
    if (t.type === 'expense') {
      totalExpense += parseFloat(t.amount || 0);
      expenseByCat[t.categoryId] = (expenseByCat[t.categoryId] || 0) + parseFloat(t.amount || 0);
    } else if (t.type === 'income') {
      totalIncome += parseFloat(t.amount || 0);
    }
  }

  const catMap = new Map(categories.map(c => [c.id, c]));
  const data = [];
  const labels = [];
  const colors = [];
  let others = 0;

  const entries = Object.entries(expenseByCat).sort((a, b) => b[1] - a[1]);
  const topN = 7;
  for (let i = 0; i < entries.length; i++) {
    const [catId, val] = entries[i];
    const cat = catMap.get(catId);
    if (i < topN) {
      data.push(val);
      labels.push(cat ? cat.name : 'Unknown');
      colors.push(cat ? cat.color : '#94a3b8');
    } else {
      others += val;
    }
  }
  if (others > 0) {
    data.push(others);
    labels.push('Other');
    colors.push('#94a3b8');
  }

  if (donutChart) {
    donutChart.destroy();
  }

  const total = totalExpense;
  donutChart = new Chart(ctx, {
    type: 'doughnut',
    data: { labels, datasets: [{ data, backgroundColor: colors, borderWidth: 0, hoverOffset: 24 }] },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: '78%',
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: 'rgba(15,23,42,0.85)',
          titleColor: '#fff', bodyColor: '#fff',
          titleFont: { weight: '700', size: 13 },
          bodyFont: { size: 12 },
          padding: 10, cornerRadius: 8,
          callbacks: {
            label: (ctx) => {
              const val = ctx.parsed;
              const pct = total > 0 ? ((val / total) * 100).toFixed(1) : 0;
              return `${ctx.label}: ${fmtCurrency(val, 'USD')} (${pct}%)`;
            }
          }
        }
      },
      animation: { animateScale: true, animateRotate: true },
    }
  });

  // Update center text
  document.getElementById('center-total').textContent = fmtCurrency(totalExpense, 'USD');
  document.getElementById('center-label').textContent = 'spent';

  return { totalExpense, totalIncome, net: totalIncome - totalExpense };
}

async function renderBudgetRing(limit, spent, periodLabel) {
  const ring = document.getElementById('budget-ring');
  const ringValue = document.getElementById('ring-value');
  const ringFill = document.getElementById('ring-fill');
  const ringCap = document.getElementById('ring-cap');

  if (!limit || limit <= 0) {
    ring.style.display = 'none';
    return;
  }

  ring.style.display = 'flex';
  const pct = Math.min(100, (spent / limit) * 100);
  // conic gradient from top (12 o'clock), clockwise
  ringFill.style.clipPath = `polygon(50% 50%, 50% 0%, ${50 + 50*Math.sin(2*Math.PI*pct/100)}% ${50 - 50*Math.cos(2*Math.PI*pct/100)}%, 50% 100%)`;
  // simpler: rotate a pseudo element via transform. Use a stroke-dasharray approach on a circle overlay instead.
  // We'll rotate using transform for reliability:
  const deg = (pct / 100) * 360;
  ringFill.style.transform = `rotate(${deg}deg)`;

  ringValue.textContent = `${Math.max(0, 100 - pct).toFixed(0)}%`;
  const remaining = limit - spent;
  ringCap.textContent = `${fmtCurrency(remaining, 'USD')} / ${fmtCurrency(limit, 'USD')}`;
  ringCap.style.color = remaining < 0 ? 'var(--danger)' : 'var(--text-muted)';
}

window.charts = { renderDonut, renderBudgetRing, fmtCurrency, fmtAmount };
