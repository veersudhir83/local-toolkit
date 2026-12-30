'use strict';

// ── Storage ────────────────────────────────────────────────────────────
const STORAGE_KEY = 'budget_tracker_transactions';

function loadTransactions() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY)) || []; }
  catch { return []; }
}

function saveTransactions(list) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
}

function generateId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

// ── State ──────────────────────────────────────────────────────────────
let transactions = loadTransactions();
let editingId = null;

// ── DOM References ─────────────────────────────────────────────────────
const balanceEl      = document.getElementById('balance');
const totalIncomeEl  = document.getElementById('total-income');
const totalExpenseEl = document.getElementById('total-expense');

const toggleFormBtn  = document.getElementById('toggle-form-btn');
const form           = document.getElementById('transaction-form');
const submitBtn      = document.getElementById('submit-btn');
const cancelBtn      = document.getElementById('cancel-btn');

const descriptionEl      = document.getElementById('description');
const amountEl           = document.getElementById('amount');
const typeEl             = document.getElementById('type');
const categoryEl         = document.getElementById('category');
const paymentMethodEl    = document.getElementById('payment-method');
const payerEl            = document.getElementById('payer');
const payerCustomGroupEl = document.getElementById('payer-custom-group');
const payerCustomEl      = document.getElementById('payer-custom');
const dateEl             = document.getElementById('date');

const searchEl         = document.getElementById('search');
const filterTypeEl     = document.getElementById('filter-type');
const filterCategoryEl = document.getElementById('filter-category');
const filterPayerEl    = document.getElementById('filter-payer');

const listEl        = document.getElementById('transaction-list');
const emptyStateEl  = document.getElementById('empty-state');
const txnCountEl    = document.getElementById('txn-count');

const exportBtn     = document.getElementById('export-btn');
const importInput   = document.getElementById('import-input');
const importStatus  = document.getElementById('import-status');

// ── Category icons ─────────────────────────────────────────────────────
const CAT_ICONS = {
  Salary:        '💼',
  Freelance:     '🧑‍💻',
  Food:          '🍔',
  Rent:          '🏠',
  Home:          '🏡',
  Transport:     '🚗',
  Utilities:     '⚡',
  Health:        '❤️',
  Entertainment: '🎬',
  Clothing:           '👕',
  'Credit Card Bill': '💳',
  Gift:               '🎁',
  Other:              '📦',
};

const PAYMENT_ICONS = {
  'Credit Card':  '💳',
  'Bank Account': '🏦',
  'Cash':         '💵',
  'PhonePay':     '📱',
  'Other':        '🔄',
};

const BUILTIN_PAYERS = ['Sudheer', 'Sruthi'];

// ── Helpers ────────────────────────────────────────────────────────────
function formatCurrency(amount) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(amount);
}

function formatDate(isoDate) {
  if (!isoDate) return '';
  const [y, m, d] = isoDate.split('-');
  return new Date(Number(y), Number(m) - 1, Number(d))
    .toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function todayISO() { return new Date().toISOString().slice(0, 10); }

function escapeHtml(str) {
  return str
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#039;');
}

// ── Animated counter ───────────────────────────────────────────────────
function animateValue(el, targetText) {
  // Parse a $ value from text, animate to it
  const target = parseFloat(targetText.replace(/[^0-9.-]/g, ''));
  if (isNaN(target)) { el.textContent = targetText; return; }

  const start    = parseFloat(el.textContent.replace(/[^0-9.-]/g, '')) || 0;
  const dur      = 600;
  const startTs  = performance.now();
  const fmt      = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

  function step(ts) {
    const p = Math.min((ts - startTs) / dur, 1);
    const ease = 1 - Math.pow(1 - p, 3); // ease-out cubic
    el.textContent = fmt.format(start + (target - start) * ease);
    if (p < 1) requestAnimationFrame(step);
  }
  requestAnimationFrame(step);
}

// ── Summary ────────────────────────────────────────────────────────────
function updateSummary() {
  const income  = transactions.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
  const expense = transactions.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
  const balance = income - expense;

  animateValue(totalIncomeEl,  formatCurrency(income));
  animateValue(totalExpenseEl, formatCurrency(expense));
  animateValue(balanceEl,      formatCurrency(balance));

  const balCard = balanceEl.closest('.card');
  if (balance > 0) {
    balCard.style.setProperty('--clr-balance', 'var(--clr-income)');
    balCard.style.borderColor = 'rgba(34,211,160,0.25)';
    balanceEl.style.color = 'var(--clr-income)';
    balCard.querySelector('.card::after') ; // handled by CSS
  } else if (balance < 0) {
    balCard.style.borderColor = 'rgba(244,83,106,0.25)';
    balanceEl.style.color = 'var(--clr-expense)';
  } else {
    balCard.style.borderColor = '';
    balanceEl.style.color = 'var(--clr-balance)';
  }
}

// ── Render List ────────────────────────────────────────────────────────
function getSelectedPayer() {
  return payerEl.value === '__custom__' ? payerCustomEl.value.trim() : payerEl.value;
}

function toggleCustomPayer() {
  const isCustom = payerEl.value === '__custom__';
  payerCustomGroupEl.classList.toggle('hidden', !isCustom);
  if (isCustom && !form.classList.contains('hidden')) {
    payerCustomEl.focus();
  }
}

function populatePayerFilter() {
  const prev = filterPayerEl.value;
  const customPayers = [...new Set(
    transactions
      .map(t => (t.payer || '').trim())
      .filter(p => p && !BUILTIN_PAYERS.includes(p))
  )].sort((a, b) => a.localeCompare(b));

  const options = ['all', ...BUILTIN_PAYERS, ...customPayers];
  filterPayerEl.innerHTML = options
    .map(p => p === 'all'
      ? '<option value="all">All Payers</option>'
      : `<option value="${escapeHtml(p)}">${escapeHtml(p)}</option>`)
    .join('');

  filterPayerEl.value = options.includes(prev) ? prev : 'all';
}

function getFiltered() {
  const query  = searchEl.value.trim().toLowerCase();
  const typeF  = filterTypeEl.value;
  const catF   = filterCategoryEl.value;
  const payerF = filterPayerEl.value;

  return transactions
    .filter(t => {
      if (typeF  !== 'all' && t.type !== typeF) return false;
      if (catF   !== 'all' && t.category !== catF) return false;
      if (payerF !== 'all' && (t.payer || '') !== payerF) return false;
      if (query  && !t.description.toLowerCase().includes(query)) return false;
      return true;
    })
    .sort((a, b) => (b.date > a.date ? 1 : b.date < a.date ? -1 : 0));
}

function renderList() {
  const filtered = getFiltered();
  listEl.innerHTML = '';

  // Update count badge
  if (txnCountEl) {
    txnCountEl.textContent = filtered.length === 1 ? '1 entry' : `${filtered.length} entries`;
  }

  if (filtered.length === 0) {
    emptyStateEl.classList.remove('hidden');
    return;
  }
  emptyStateEl.classList.add('hidden');

  filtered.forEach(t => {
    const li = document.createElement('li');
    li.className = `txn txn--${t.type}`;
    li.dataset.id = t.id;
    const sign = t.type === 'income' ? '+' : '−';
    const icon = CAT_ICONS[t.category] || '📦';
    const paymentHtml = t.paymentMethod
      ? `<span class="txn__payment-pill">${PAYMENT_ICONS[t.paymentMethod] || '🔄'} ${escapeHtml(t.paymentMethod)}</span>`
      : '';
    const payerHtml = t.payer
      ? `<span class="txn__payer-pill">👤 ${escapeHtml(t.payer)}</span>`
      : '';

    li.innerHTML = `
      <div class="txn__icon">${icon}</div>
      <div class="txn__info">
        <div class="txn__description">${escapeHtml(t.description)}</div>
        <div class="txn__meta">
          <span class="txn__date">${formatDate(t.date)}</span>
          <span class="txn__cat-pill">${escapeHtml(t.category)}</span>
          ${paymentHtml}
          ${payerHtml}
        </div>
      </div>
      <span class="txn__amount">${sign}${formatCurrency(t.amount)}</span>
      <div class="txn__actions">
        <button class="txn__edit" aria-label="Edit transaction" title="Edit">✎</button>
        <button class="txn__delete" aria-label="Delete transaction" title="Delete">✕</button>
      </div>
    `;

    li.querySelector('.txn__edit').addEventListener('click', () => startEdit(t.id));
    li.querySelector('.txn__delete').addEventListener('click', () => deleteTransaction(t.id));
    listEl.appendChild(li);
  });
}

// ── Add / Edit / Delete ────────────────────────────────────────────────
function addTransaction(data) {
  transactions.unshift({ id: generateId(), ...data });
  saveTransactions(transactions);
  populatePayerFilter();
  updateSummary();
  renderList();
}

function updateTransaction(id, data) {
  const idx = transactions.findIndex(t => t.id === id);
  if (idx === -1) return;
  transactions[idx] = { ...transactions[idx], ...data };
  saveTransactions(transactions);
  populatePayerFilter();
  updateSummary();
  renderList();
}

function startEdit(id) {
  const t = transactions.find(x => x.id === id);
  if (!t) return;

  editingId = id;
  descriptionEl.value   = t.description;
  amountEl.value        = t.amount;
  typeEl.value          = t.type;
  categoryEl.value      = t.category;
  paymentMethodEl.value = t.paymentMethod || 'Credit Card';
  const payer = (t.payer || '').trim();
  if (!payer || BUILTIN_PAYERS.includes(payer)) {
    payerEl.value       = payer || 'Sudheer';
    payerCustomEl.value = '';
  } else {
    payerEl.value       = '__custom__';
    payerCustomEl.value = payer;
  }
  toggleCustomPayer();
  dateEl.value          = t.date;

  submitBtn.textContent = 'Update Transaction';
  openForm();
  form.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function deleteTransaction(id) {
  if (editingId === id) closeForm();
  const item = listEl.querySelector(`[data-id="${id}"]`);
  if (item) {
    item.style.transition = 'opacity 0.2s ease, transform 0.2s ease';
    item.style.opacity    = '0';
    item.style.transform  = 'translateX(20px)';
    setTimeout(() => {
      transactions = transactions.filter(t => t.id !== id);
      saveTransactions(transactions);
      populatePayerFilter();
      updateSummary();
      renderList();
    }, 200);
  } else {
    transactions = transactions.filter(t => t.id !== id);
    saveTransactions(transactions);
    populatePayerFilter();
    updateSummary();
    renderList();
  }
}

// ── Export ─────────────────────────────────────────────────────────────
function exportTransactions() {
  const blob = new Blob([JSON.stringify(transactions, null, 2)], { type: 'application/json' });
  const url  = URL.createObjectURL(blob);
  const a    = Object.assign(document.createElement('a'), {
    href: url, download: 'budget-tracker-data.json'
  });
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

// ── Import ─────────────────────────────────────────────────────────────
function importTransactions(file) {
  if (!file) return;
  const reader = new FileReader();

  reader.onload = e => {
    try {
      const parsed = JSON.parse(e.target.result);
      if (!Array.isArray(parsed)) throw new Error('Expected a JSON array.');

      const valid = parsed.filter(t =>
        t && typeof t.id === 'string' &&
        typeof t.description === 'string' && t.description.trim() &&
        typeof t.amount === 'number' && t.amount > 0 &&
        (t.type === 'income' || t.type === 'expense') &&
        typeof t.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(t.date)
      );

      if (valid.length === 0) throw new Error('No valid transactions found in file.');

      const existingIds = new Set(transactions.map(t => t.id));
      const newEntries  = valid.filter(t => !existingIds.has(t.id));
      const skipped     = valid.length - newEntries.length;

      transactions = [...transactions, ...newEntries]
        .sort((a, b) => b.date > a.date ? 1 : b.date < a.date ? -1 : 0);

      saveTransactions(transactions);
      populatePayerFilter();
      updateSummary();
      renderList();

      let msg = `✓ Imported ${newEntries.length} transaction${newEntries.length !== 1 ? 's' : ''}.`;
      if (skipped > 0) msg += ` ${skipped} duplicate${skipped !== 1 ? 's' : ''} skipped.`;
      showStatus(msg, false);
    } catch (err) {
      showStatus(`✗ ${err.message}`, true);
    }
    importInput.value = '';
  };

  reader.readAsText(file);
}

function showStatus(msg, isError) {
  if (!importStatus) return;
  importStatus.textContent = msg;
  importStatus.className   = 'toolbar__hint' + (isError ? ' toolbar__hint--error' : ' toolbar__hint--ok');
  const wrap = document.getElementById('import-status-wrap');
  if (wrap) {
    wrap.classList.remove('hidden');
    setTimeout(() => wrap.classList.add('hidden'), 4500);
  }
}

// ── Form Validation ────────────────────────────────────────────────────
function validateForm() {
  let valid = true;
  [descriptionEl, amountEl, dateEl, payerCustomEl].forEach(el => el.classList.remove('invalid'));

  if (!descriptionEl.value.trim()) { descriptionEl.classList.add('invalid'); valid = false; }
  const amt = parseFloat(amountEl.value);
  if (isNaN(amt) || amt <= 0)      { amountEl.classList.add('invalid');     valid = false; }
  if (!dateEl.value)               { dateEl.classList.add('invalid');       valid = false; }
  if (payerEl.value === '__custom__' && !payerCustomEl.value.trim()) {
    payerCustomEl.classList.add('invalid');
    valid = false;
  }

  return valid;
}

// ── Form Open / Close ──────────────────────────────────────────────────
function openForm() {
  form.classList.remove('hidden');
  toggleFormBtn.setAttribute('aria-expanded', 'true');
  toggleFormBtn.childNodes.forEach(n => { if (n.nodeType === 3) n.textContent = ' Close Form'; });
  descriptionEl.focus();
}

function closeForm() {
  form.classList.add('hidden');
  toggleFormBtn.setAttribute('aria-expanded', 'false');
  toggleFormBtn.childNodes.forEach(n => { if (n.nodeType === 3) n.textContent = ' Add a Transaction'; });
  editingId = null;
  submitBtn.textContent = 'Save Transaction';
  form.reset();
  payerEl.value = 'Sudheer';
  toggleCustomPayer();
  dateEl.value = todayISO(); // restore after reset
  [descriptionEl, amountEl, dateEl, payerCustomEl].forEach(el => el.classList.remove('invalid'));
}

// ── Event Listeners ────────────────────────────────────────────────────
toggleFormBtn.addEventListener('click', () => {
  form.classList.contains('hidden') ? openForm() : closeForm();
});

cancelBtn.addEventListener('click', closeForm);

categoryEl.addEventListener('change', () => {
  if (!editingId && categoryEl.value === 'Credit Card Bill') {
    typeEl.value = 'expense';
    paymentMethodEl.value = 'Bank Account';
  }
});

payerEl.addEventListener('change', toggleCustomPayer);

form.addEventListener('submit', e => {
  e.preventDefault();
  if (!validateForm()) return;

  const payload = {
    description:   descriptionEl.value.trim(),
    amount:        parseFloat(parseFloat(amountEl.value).toFixed(2)),
    type:          typeEl.value,
    category:      categoryEl.value,
    paymentMethod: paymentMethodEl.value,
    payer:         getSelectedPayer(),
    date:          dateEl.value,
  };

  if (editingId) {
    updateTransaction(editingId, payload);
  } else {
    addTransaction(payload);
  }

  closeForm();
});

searchEl.addEventListener('input', renderList);
filterTypeEl.addEventListener('change', renderList);
filterCategoryEl.addEventListener('change', renderList);
filterPayerEl.addEventListener('change', renderList);
exportBtn.addEventListener('click', exportTransactions);
importInput.addEventListener('change', e => importTransactions(e.target.files[0]));

// ── Init ───────────────────────────────────────────────────────────────
dateEl.value = todayISO();
populatePayerFilter();
updateSummary();
renderList();
