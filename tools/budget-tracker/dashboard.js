'use strict';

// ── Storage ────────────────────────────────────────────────────────────
const STORAGE_KEY = 'budget_tracker_transactions';

function loadTransactions() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY)) || []; }
  catch { return []; }
}

function todayISO()    { return new Date().toISOString().slice(0, 10); }
function currentMonth(){ return todayISO().slice(0, 7); }

function formatCurrency(n) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(n);
}

// ── Category colour palette ────────────────────────────────────────────
const CATEGORY_COLORS = {
  Salary:        '#6366f1',
  Freelance:     '#8b5cf6',
  Food:          '#f59e0b',
  Rent:          '#f4536a',
  Home:          '#a855f7',
  Transport:     '#3b82f6',
  Utilities:     '#06b6d4',
  Health:        '#22d3a0',
  Entertainment: '#f97316',
  Clothing:           '#ec4899',
  'Credit Card Bill': '#14b8a6',
  Gift:               '#e11d48',
  Other:              '#6b7599',
};

function catColor(cat) { return CATEGORY_COLORS[cat] || '#6b7599'; }

const PAYMENT_COLORS = {
  'Credit Card':  '#6366f1',
  'Bank Account': '#0ea5e9',
  'Cash':         '#22d3a0',
  'PhonePay':     '#8b5cf6',
  'Other':        '#f59e0b',
  'Unspecified':  '#6b7599',
};

function paymentColor(method) { return PAYMENT_COLORS[method] || '#6b7599'; }

const BUILTIN_PAYERS = ['Sudheer', 'Sruthi'];
const PAYER_COLORS = {
  Sudheer:     '#6366f1',
  Sruthi:      '#ec4899',
  Unspecified: '#6b7599',
};
const CUSTOM_PAYER_PALETTE = ['#22d3a0', '#f59e0b', '#06b6d4', '#f97316', '#8b5cf6', '#3b82f6'];

function payerColor(payer) {
  if (PAYER_COLORS[payer]) return PAYER_COLORS[payer];
  let hash = 0;
  for (let i = 0; i < payer.length; i++) hash = (hash * 31 + payer.charCodeAt(i)) >>> 0;
  return CUSTOM_PAYER_PALETTE[hash % CUSTOM_PAYER_PALETTE.length];
}

function rgba(hex, a) {
  const r = parseInt(hex.slice(1,3), 16);
  const g = parseInt(hex.slice(3,5), 16);
  const b = parseInt(hex.slice(5,7), 16);
  return `rgba(${r},${g},${b},${a})`;
}

// ── Chart.js global defaults for dark theme ────────────────────────────
Chart.defaults.color            = '#6b7599';
Chart.defaults.borderColor      = 'rgba(255,255,255,0.06)';
Chart.defaults.font.family      = "'Inter', sans-serif";
Chart.defaults.font.size        = 12;

const GRID_COLOR   = 'rgba(255,255,255,0.05)';
const TOOLTIP_BG   = '#1a1f2e';
const TOOLTIP_BORDER = 'rgba(255,255,255,0.1)';

function darkTooltip() {
  return {
    backgroundColor:  TOOLTIP_BG,
    borderColor:      TOOLTIP_BORDER,
    borderWidth:      1,
    padding:          12,
    titleColor:       '#f0f4ff',
    bodyColor:        '#c5cce8',
    cornerRadius:     8,
    titleFont:        { weight: '700', size: 13 },
    bodyFont:         { size: 12 },
    displayColors:    true,
    boxWidth:         10,
    boxHeight:        10,
    boxPadding:       4,
  };
}

// ── State ──────────────────────────────────────────────────────────────
let allTransactions = loadTransactions();
let charts = {};

// ── DOM refs ───────────────────────────────────────────────────────────
const dashMonthEl   = document.getElementById('dash-month');
const dashYearEl    = document.getElementById('dash-year-range');
const dashFromEl    = document.getElementById('dash-from');
const dashToEl      = document.getElementById('dash-to');
const dashPayerEl   = document.getElementById('dash-payer');
const dashResetBtn  = document.getElementById('dash-reset');

const dashIncomeEl  = document.getElementById('dash-income');
const dashExpenseEl = document.getElementById('dash-expense');
const dashBalanceEl = document.getElementById('dash-balance');
const dashCountEl   = document.getElementById('dash-count');

const breakdownBody = document.getElementById('breakdown-body');
const dashEmptyEl   = document.getElementById('dash-empty');
const tableEl       = document.getElementById('breakdown-table');

// ── Helpers ────────────────────────────────────────────────────────────
function escapeHtml(str) {
  return str
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#039;');
}

function getPayerFilteredTransactions() {
  const payer = dashPayerEl.value;
  if (!payer || payer === 'all') return allTransactions;
  return allTransactions.filter(t => (t.payer || 'Unspecified') === payer);
}

function getFilteredTransactions() {
  const month = dashMonthEl.value;
  const year  = dashYearEl.value;
  const from  = dashFromEl.value;
  const to    = dashToEl.value;
  return getPayerFilteredTransactions().filter(t => {
    if (month && !t.date.startsWith(month))                   return false;
    if (year && year !== 'all' && !t.date.startsWith(year))   return false;
    if (from && t.date < from)                                return false;
    if (to && t.date > to)                                    return false;
    return true;
  });
}

function groupByMonth(txns) {
  const map = {};
  txns.forEach(t => {
    const m = t.date.slice(0, 7);
    if (!map[m]) map[m] = { income: 0, expense: 0 };
    map[m][t.type] += t.amount;
  });
  return map;
}

function groupByCategory(txns, type) {
  const map = {};
  txns.filter(t => t.type === type).forEach(t => {
    if (!map[t.category]) map[t.category] = { total: 0, count: 0 };
    map[t.category].total  += t.amount;
    map[t.category].count  += 1;
  });
  return map;
}

function groupByPaymentMethod(txns) {
  const map = {};
  txns.forEach(t => {
    const method = t.paymentMethod || 'Unspecified';
    if (!map[method]) map[method] = { income: 0, expense: 0, count: 0 };
    map[method][t.type] += t.amount;
    map[method].count   += 1;
  });
  return map;
}

function groupByPayer(txns) {
  const map = {};
  txns.forEach(t => {
    const payer = (t.payer || '').trim() || 'Unspecified';
    if (!map[payer]) map[payer] = { income: 0, expense: 0, count: 0 };
    map[payer][t.type] += t.amount;
    map[payer].count   += 1;
  });
  return map;
}

// ── Animated counter ───────────────────────────────────────────────────
function animateValue(el, target) {
  const start   = parseFloat(el.textContent.replace(/[^0-9.-]/g, '')) || 0;
  const dur     = 700;
  const startTs = performance.now();
  const fmt     = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

  function step(ts) {
    const p    = Math.min((ts - startTs) / dur, 1);
    const ease = 1 - Math.pow(1 - p, 3);
    el.textContent = fmt.format(start + (target - start) * ease);
    if (p < 1) requestAnimationFrame(step);
  }
  requestAnimationFrame(step);
}

// ── KPI strip ──────────────────────────────────────────────────────────
function updateKPIs(txns) {
  const income  = txns.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
  const expense = txns.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
  const balance = income - expense;

  animateValue(dashIncomeEl,  income);
  animateValue(dashExpenseEl, expense);
  animateValue(dashBalanceEl, balance);
  dashCountEl.textContent = txns.length;

  const balCard = dashBalanceEl.closest('.card');
  if (balance > 0) {
    balCard.style.borderColor  = 'rgba(34,211,160,0.3)';
    dashBalanceEl.style.color  = 'var(--clr-income)';
  } else if (balance < 0) {
    balCard.style.borderColor  = 'rgba(244,83,106,0.3)';
    dashBalanceEl.style.color  = 'var(--clr-expense)';
  } else {
    balCard.style.borderColor  = '';
    dashBalanceEl.style.color  = 'var(--clr-balance)';
  }
}

// ── Chart: Monthly Bar ────────────────────────────────────────────────
function buildMonthlyBar() {
  const monthly  = groupByMonth(getPayerFilteredTransactions());
  const labels   = Object.keys(monthly).sort();
  const incomes  = labels.map(m => monthly[m].income  || 0);
  const expenses = labels.map(m => monthly[m].expense || 0);

  const ctx = document.getElementById('chart-monthly-bar').getContext('2d');
  if (charts.monthlyBar) charts.monthlyBar.destroy();

  charts.monthlyBar = new Chart(ctx, {
    type: 'bar',
    data: {
      labels,
      datasets: [
        {
          label: 'Income',
          data: incomes,
          backgroundColor: rgba('#22d3a0', 0.7),
          borderColor:     '#22d3a0',
          borderWidth:     1,
          borderRadius:    6,
          borderSkipped:   false,
        },
        {
          label: 'Expenses',
          data: expenses,
          backgroundColor: rgba('#f4536a', 0.7),
          borderColor:     '#f4536a',
          borderWidth:     1,
          borderRadius:    6,
          borderSkipped:   false,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      animation: { duration: 800, easing: 'easeOutQuart' },
      plugins: {
        legend: {
          position: 'top',
          labels: { usePointStyle: true, pointStyle: 'circle', padding: 20 }
        },
        tooltip: {
          ...darkTooltip(),
          callbacks: { label: c => `  ${c.dataset.label}: ${formatCurrency(c.parsed.y)}` },
        },
      },
      scales: {
        y: {
          grid: { color: GRID_COLOR },
          ticks: { callback: v => '$' + (v >= 1000 ? (v/1000).toFixed(0)+'k' : v) },
        },
        x: { grid: { display: false } },
      },
    },
  });
}

// ── Chart: Trend Line ─────────────────────────────────────────────────
function buildTrendLine() {
  const monthly  = groupByMonth(getPayerFilteredTransactions());
  const labels   = Object.keys(monthly).sort();
  let running    = 0;
  const net      = labels.map(m => {
    running += (monthly[m].income || 0) - (monthly[m].expense || 0);
    return running;
  });

  // Build gradient
  const ctx = document.getElementById('chart-trend-line').getContext('2d');
  if (charts.trendLine) charts.trendLine.destroy();

  const grad = ctx.createLinearGradient(0, 0, 0, 240);
  grad.addColorStop(0,   rgba('#6366f1', 0.3));
  grad.addColorStop(1,   rgba('#6366f1', 0.0));

  charts.trendLine = new Chart(ctx, {
    type: 'line',
    data: {
      labels,
      datasets: [{
        label: 'Cumulative Balance',
        data: net,
        borderColor:     '#818cf8',
        backgroundColor: grad,
        borderWidth:     2.5,
        pointBackgroundColor: '#818cf8',
        pointBorderColor:    '#0a0d14',
        pointBorderWidth:    2,
        pointRadius:     5,
        pointHoverRadius: 7,
        fill:    true,
        tension: 0.4,
      }],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      animation: { duration: 900, easing: 'easeOutQuart' },
      plugins: {
        legend: { display: false },
        tooltip: {
          ...darkTooltip(),
          callbacks: { label: c => `  Balance: ${formatCurrency(c.parsed.y)}` },
        },
      },
      scales: {
        y: {
          grid: { color: GRID_COLOR },
          ticks: { callback: v => '$' + (Math.abs(v) >= 1000 ? (v/1000).toFixed(0)+'k' : v) },
        },
        x: { grid: { display: false } },
      },
    },
  });
}

// ── Chart: Doughnut ───────────────────────────────────────────────────
function buildDonut(canvasId, key, txns, type) {
  const groups = groupByCategory(txns, type);
  const labels = Object.keys(groups).sort((a, b) => groups[b].total - groups[a].total);
  const data   = labels.map(l => groups[l].total);
  const colors = labels.map(catColor);

  const ctx = document.getElementById(canvasId).getContext('2d');
  if (charts[key]) charts[key].destroy();

  charts[key] = new Chart(ctx, {
    type: 'doughnut',
    data: {
      labels,
      datasets: [{
        data,
        backgroundColor: colors.map(c => rgba(c, 0.85)),
        borderColor:     colors,
        borderWidth:     1,
        hoverOffset:     10,
        hoverBorderWidth: 2,
      }],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      animation: { duration: 900, animateRotate: true, animateScale: true },
      cutout: '65%',
      plugins: {
        legend: {
          position: 'right',
          labels: {
            usePointStyle: true,
            pointStyle:    'circle',
            padding:       16,
            font:          { size: 12 },
            color:         '#c5cce8',
          },
        },
        tooltip: {
          ...darkTooltip(),
          callbacks: { label: c => `  ${c.label}: ${formatCurrency(c.parsed)}` },
        },
      },
    },
  });
}

// ── Chart: Payment Method Doughnut & Bar ──────────────────────────────
function buildPaymentDonut(txns) {
  const groups = groupByPaymentMethod(txns.filter(t => t.type === 'expense'));
  const labels = Object.keys(groups).sort((a, b) => groups[b].expense - groups[a].expense);
  const data   = labels.map(l => groups[l].expense);
  const colors = labels.map(paymentColor);

  const ctx = document.getElementById('chart-payment-donut').getContext('2d');
  if (charts.paymentDonut) charts.paymentDonut.destroy();

  charts.paymentDonut = new Chart(ctx, {
    type: 'doughnut',
    data: {
      labels,
      datasets: [{
        data,
        backgroundColor: colors.map(c => rgba(c, 0.85)),
        borderColor:     colors,
        borderWidth:     1,
        hoverOffset:     10,
        hoverBorderWidth: 2,
      }],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      animation: { duration: 900, animateRotate: true, animateScale: true },
      cutout: '65%',
      plugins: {
        legend: {
          position: 'right',
          labels: {
            usePointStyle: true,
            pointStyle:    'circle',
            padding:       16,
            font:          { size: 12 },
            color:         '#c5cce8',
          },
        },
        tooltip: {
          ...darkTooltip(),
          callbacks: { label: c => `  ${c.label}: ${formatCurrency(c.parsed)}` },
        },
      },
    },
  });
}

function buildPaymentBar(txns) {
  const groups   = groupByPaymentMethod(txns);
  const labels   = Object.keys(groups).sort((a, b) =>
    (groups[b].income + groups[b].expense) - (groups[a].income + groups[a].expense)
  );
  const incomes  = labels.map(m => groups[m].income  || 0);
  const expenses = labels.map(m => groups[m].expense || 0);

  const ctx = document.getElementById('chart-payment-bar').getContext('2d');
  if (charts.paymentBar) charts.paymentBar.destroy();

  charts.paymentBar = new Chart(ctx, {
    type: 'bar',
    data: {
      labels,
      datasets: [
        {
          label: 'Income',
          data: incomes,
          backgroundColor: rgba('#22d3a0', 0.7),
          borderColor:     '#22d3a0',
          borderWidth:     1,
          borderRadius:    6,
          borderSkipped:   false,
        },
        {
          label: 'Expenses',
          data: expenses,
          backgroundColor: rgba('#f4536a', 0.7),
          borderColor:     '#f4536a',
          borderWidth:     1,
          borderRadius:    6,
          borderSkipped:   false,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      animation: { duration: 800, easing: 'easeOutQuart' },
      plugins: {
        legend: {
          position: 'top',
          labels: { usePointStyle: true, pointStyle: 'circle', padding: 20 }
        },
        tooltip: {
          ...darkTooltip(),
          callbacks: { label: c => `  ${c.dataset.label}: ${formatCurrency(c.parsed.y)}` },
        },
      },
      scales: {
        y: {
          grid: { color: GRID_COLOR },
          ticks: { callback: v => '$' + (v >= 1000 ? (v/1000).toFixed(0)+'k' : v) },
        },
        x: { grid: { display: false } },
      },
    },
  });
}

// ── Chart: Payer Doughnut & Bar ───────────────────────────────────────
function buildPayerDonut(txns) {
  const groups = groupByPayer(txns.filter(t => t.type === 'expense'));
  const labels = Object.keys(groups).sort((a, b) => groups[b].expense - groups[a].expense);
  const data   = labels.map(l => groups[l].expense);
  const colors = labels.map(payerColor);

  const ctx = document.getElementById('chart-payer-donut').getContext('2d');
  if (charts.payerDonut) charts.payerDonut.destroy();

  charts.payerDonut = new Chart(ctx, {
    type: 'doughnut',
    data: {
      labels,
      datasets: [{
        data,
        backgroundColor: colors.map(c => rgba(c, 0.85)),
        borderColor:     colors,
        borderWidth:     1,
        hoverOffset:     10,
        hoverBorderWidth: 2,
      }],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      animation: { duration: 900, animateRotate: true, animateScale: true },
      cutout: '65%',
      plugins: {
        legend: {
          position: 'right',
          labels: {
            usePointStyle: true,
            pointStyle:    'circle',
            padding:       16,
            font:          { size: 12 },
            color:         '#c5cce8',
          },
        },
        tooltip: {
          ...darkTooltip(),
          callbacks: { label: c => `  ${c.label}: ${formatCurrency(c.parsed)}` },
        },
      },
    },
  });
}

function buildPayerBar(txns) {
  const groups   = groupByPayer(txns);
  const labels   = Object.keys(groups).sort((a, b) =>
    (groups[b].income + groups[b].expense) - (groups[a].income + groups[a].expense)
  );
  const incomes  = labels.map(p => groups[p].income  || 0);
  const expenses = labels.map(p => groups[p].expense || 0);

  const ctx = document.getElementById('chart-payer-bar').getContext('2d');
  if (charts.payerBar) charts.payerBar.destroy();

  charts.payerBar = new Chart(ctx, {
    type: 'bar',
    data: {
      labels,
      datasets: [
        {
          label: 'Income',
          data: incomes,
          backgroundColor: rgba('#22d3a0', 0.7),
          borderColor:     '#22d3a0',
          borderWidth:     1,
          borderRadius:    6,
          borderSkipped:   false,
        },
        {
          label: 'Expenses',
          data: expenses,
          backgroundColor: rgba('#f4536a', 0.7),
          borderColor:     '#f4536a',
          borderWidth:     1,
          borderRadius:    6,
          borderSkipped:   false,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      animation: { duration: 800, easing: 'easeOutQuart' },
      plugins: {
        legend: {
          position: 'top',
          labels: { usePointStyle: true, pointStyle: 'circle', padding: 20 }
        },
        tooltip: {
          ...darkTooltip(),
          callbacks: { label: c => `  ${c.dataset.label}: ${formatCurrency(c.parsed.y)}` },
        },
      },
      scales: {
        y: {
          grid: { color: GRID_COLOR },
          ticks: { callback: v => '$' + (v >= 1000 ? (v/1000).toFixed(0)+'k' : v) },
        },
        x: { grid: { display: false } },
      },
    },
  });
}

// ── Breakdown Table ────────────────────────────────────────────────────
function buildBreakdownTable(txns) {
  if (txns.length === 0) {
    dashEmptyEl.classList.remove('hidden');
    tableEl.classList.add('hidden');
    return;
  }

  dashEmptyEl.classList.add('hidden');
  tableEl.classList.remove('hidden');

  const totalIncome  = txns.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
  const totalExpense = txns.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);

  const rows = [];
  ['income', 'expense'].forEach(type => {
    const groups = groupByCategory(txns, type);
    const total  = type === 'income' ? totalIncome : totalExpense;
    Object.entries(groups)
      .sort((a, b) => b[1].total - a[1].total)
      .forEach(([cat, { total: catTotal, count }]) => {
        rows.push({ cat, type, total: catTotal, count, pct: total > 0 ? catTotal / total * 100 : 0 });
      });
  });

  breakdownBody.innerHTML = rows.map(r => `
    <tr>
      <td style="font-weight:600;color:var(--clr-text)">
        <span class="cat-dot" style="background:${catColor(r.cat)}"></span>
        ${escapeHtml(r.cat)}
      </td>
      <td><span class="type-badge type-badge--${r.type}">${r.type}</span></td>
      <td class="num ${r.type === 'income' ? 'clr-income' : 'clr-expense'}">${formatCurrency(r.total)}</td>
      <td class="num">${r.count}</td>
      <td>
        <div class="bar-cell">
          <div class="bar-cell__track">
            <div class="bar-cell__fill" style="width:${r.pct.toFixed(1)}%;background:${catColor(r.cat)}"></div>
          </div>
          <span class="bar-cell__label">${r.pct.toFixed(1)}%</span>
        </div>
      </td>
    </tr>
  `).join('');
}

// ── Month & Year dropdowns ─────────────────────────────────────────────
function formatMonthLabel(ym) {
  const [y, m] = ym.split('-');
  return new Date(Number(y), Number(m) - 1, 1)
    .toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
}

function populateMonths() {
  const months = [...new Set([
    currentMonth(),
    ...allTransactions.map(t => (t.date || '').slice(0, 7)).filter(Boolean)
  ])].sort().reverse();
  dashMonthEl.innerHTML = '<option value="">All Months</option>' +
    months.map(m => `<option value="${m}">${formatMonthLabel(m)}</option>`).join('');
}

function populateYears() {
  const years = [...new Set(allTransactions.map(t => t.date.slice(0, 4)))].sort().reverse();
  dashYearEl.innerHTML = '<option value="all">All Years</option>' +
    years.map(y => `<option value="${y}">${y}</option>`).join('');
}

function populatePayers() {
  const customPayers = [...new Set(
    allTransactions
      .map(t => (t.payer || '').trim())
      .filter(p => p && !BUILTIN_PAYERS.includes(p))
  )].sort((a, b) => a.localeCompare(b));
  const hasUnspecified = allTransactions.some(t => !(t.payer || '').trim());

  const options = ['all', ...BUILTIN_PAYERS, ...customPayers, ...(hasUnspecified ? ['Unspecified'] : [])];
  dashPayerEl.innerHTML = options
    .map(p => p === 'all'
      ? '<option value="all">All Payers</option>'
      : `<option value="${escapeHtml(p)}">${escapeHtml(p)}</option>`)
    .join('');
}

// ── Full render ────────────────────────────────────────────────────────
function renderDashboard() {
  const txns = getFilteredTransactions();
  updateKPIs(txns);
  buildMonthlyBar();
  buildTrendLine();
  buildDonut('chart-expense-donut', 'expenseDonut', txns, 'expense');
  buildDonut('chart-income-donut',  'incomeDonut',  txns, 'income');
  buildPaymentDonut(txns);
  buildPaymentBar(txns);
  buildPayerDonut(txns);
  buildPayerBar(txns);
  buildBreakdownTable(txns);
}

// ── Controls ───────────────────────────────────────────────────────────
function clearDateRange() {
  dashFromEl.value = '';
  dashToEl.value   = '';
  dashFromEl.removeAttribute('max');
  dashToEl.removeAttribute('min');
}

function onDateRangeChange() {
  if (dashFromEl.value || dashToEl.value) {
    dashMonthEl.value = '';
    dashYearEl.value  = 'all';
  }
  if (dashFromEl.value) dashToEl.min = dashFromEl.value;
  else dashToEl.removeAttribute('min');
  if (dashToEl.value) dashFromEl.max = dashToEl.value;
  else dashFromEl.removeAttribute('max');
  renderDashboard();
}

dashMonthEl.addEventListener('change', () => {
  if (dashMonthEl.value) {
    dashYearEl.value = 'all';
    clearDateRange();
  }
  renderDashboard();
});

dashYearEl.addEventListener('change', () => {
  if (dashYearEl.value !== 'all') {
    dashMonthEl.value = '';
    clearDateRange();
  }
  renderDashboard();
});

dashFromEl.addEventListener('change', onDateRangeChange);
dashToEl.addEventListener('change', onDateRangeChange);

dashPayerEl.addEventListener('change', renderDashboard);

dashResetBtn.addEventListener('click', () => {
  dashMonthEl.value = '';
  dashYearEl.value  = 'all';
  clearDateRange();
  dashPayerEl.value = 'all';
  renderDashboard();
});

// ── Init ───────────────────────────────────────────────────────────────
populateMonths();
dashMonthEl.value = currentMonth();
populateYears();
populatePayers();
renderDashboard();
