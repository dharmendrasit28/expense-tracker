const transactionForm = document.getElementById('transactionForm');
const titleInput = document.getElementById('title');
const amountInput = document.getElementById('amount');
const typeInput = document.getElementById('type');
const categoryInput = document.getElementById('category');
const dateInput = document.getElementById('date');

const balanceValue = document.getElementById('balanceValue');
const incomeValue = document.getElementById('incomeValue');
const expenseValue = document.getElementById('expenseValue');
const transactionList = document.getElementById('transactionList');
const tabButtons = document.querySelectorAll('.tab-btn');

dateInput.valueAsDate = new Date();

let transactions = [];
let currentRange = 'day';
let barChart, categoryChart;

const CATEGORY_COLORS = {
  Food: '#fa709a',
  Transport: '#4facfe',
  Shopping: '#f6d365',
  Bills: '#fda085',
  Entertainment: '#a18cd1',
  Health: '#38ef7d',
  Salary: '#11998e',
  Other: '#c0c0c0'
};

function formatCurrency(num) {
  return '₹' + Number(num).toLocaleString('en-IN', { maximumFractionDigits: 2 });
}

transactionForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const transaction = {
    title: titleInput.value.trim(),
    amount: parseFloat(amountInput.value),
    type: typeInput.value,
    category: categoryInput.value,
    date: dateInput.value,
    createdAt: Date.now()
  };

  if (!transaction.title || isNaN(transaction.amount) || transaction.amount <= 0) return;

  try {
    await db.collection('transactions').add(transaction);
    transactionForm.reset();
    dateInput.valueAsDate = new Date();
  } catch (err) {
    console.error('Failed to save transaction:', err);
    alert('Could not save transaction: ' + err.message);
  }
});

tabButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    tabButtons.forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    currentRange = btn.dataset.range;
    renderCharts();
  });
});

db.collection('transactions').orderBy('date', 'desc').onSnapshot(
  (snapshot) => {
    transactions = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
    renderSummary();
    renderList();
    renderCharts();
  },
  (err) => {
    console.error('Failed to load transactions:', err);
    alert('Could not load transactions: ' + err.message);
  }
);

function renderSummary() {
  const income = transactions.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0);
  const expense = transactions.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
  balanceValue.textContent = formatCurrency(income - expense);
  incomeValue.textContent = formatCurrency(income);
  expenseValue.textContent = formatCurrency(expense);
}

function renderList() {
  transactionList.innerHTML = '';
  if (transactions.length === 0) {
    transactionList.innerHTML = '<li class="empty-state">No transactions yet. Add one above!</li>';
    return;
  }
  transactions.forEach((t) => {
    const li = document.createElement('li');
    li.className = `transaction-item ${t.type}`;
    li.innerHTML = `
      <div class="t-info">
        <span class="t-title">${escapeHtml(t.title)}</span>
        <span class="t-meta">${escapeHtml(t.category)} • ${t.date}</span>
      </div>
      <div style="display:flex;align-items:center;">
        <span class="t-amount ${t.type}">${t.type === 'income' ? '+' : '-'}${formatCurrency(t.amount)}</span>
        <button class="t-delete" data-id="${t.id}" title="Delete">✕</button>
      </div>
    `;
    transactionList.appendChild(li);
  });

  document.querySelectorAll('.t-delete').forEach((btn) => {
    btn.addEventListener('click', async () => {
      await db.collection('transactions').doc(btn.dataset.id).delete();
    });
  });
}

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

function getRangeLabel(dateStr) {
  const d = new Date(dateStr);
  if (currentRange === 'day') {
    return d.toLocaleDateString('en-IN', { weekday: 'short' });
  }
  if (currentRange === 'week') {
    const oneJan = new Date(d.getFullYear(), 0, 1);
    const week = Math.ceil(((d - oneJan) / 86400000 + oneJan.getDay() + 1) / 7);
    return `Week ${week}`;
  }
  return d.toLocaleDateString('en-IN', { month: 'short' });
}

function getFilteredTransactions() {
  const now = new Date();
  return transactions.filter((t) => {
    const d = new Date(t.date);
    if (currentRange === 'day') {
      const diff = (now - d) / 86400000;
      return diff >= 0 && diff <= 6;
    }
    if (currentRange === 'week') {
      const diff = (now - d) / 86400000;
      return diff >= 0 && diff <= 56;
    }
    return d.getFullYear() === now.getFullYear();
  });
}

function renderCharts() {
  const filtered = getFilteredTransactions();

  const grouped = {};
  filtered.forEach((t) => {
    const label = getRangeLabel(t.date);
    if (!grouped[label]) grouped[label] = { income: 0, expense: 0 };
    grouped[label][t.type] += t.amount;
  });

  const labels = Object.keys(grouped);
  const incomeData = labels.map((l) => grouped[l].income);
  const expenseData = labels.map((l) => grouped[l].expense);

  const barCtx = document.getElementById('barChart').getContext('2d');
  if (barChart) barChart.destroy();
  barChart = new Chart(barCtx, {
    type: 'bar',
    data: {
      labels: labels.length ? labels : ['No data'],
      datasets: [
        {
          label: 'Income',
          data: incomeData.length ? incomeData : [0],
          backgroundColor: '#38ef7d',
          borderRadius: 8
        },
        {
          label: 'Expense',
          data: expenseData.length ? expenseData : [0],
          backgroundColor: '#fa709a',
          borderRadius: 8
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        title: { display: true, text: `${currentRange.charAt(0).toUpperCase() + currentRange.slice(1)}-wise Overview`, font: { size: 14, weight: 'bold' } },
        legend: { position: 'bottom' }
      },
      scales: { y: { beginAtZero: true } }
    }
  });

  const catTotals = {};
  filtered.filter((t) => t.type === 'expense').forEach((t) => {
    catTotals[t.category] = (catTotals[t.category] || 0) + t.amount;
  });
  const catLabels = Object.keys(catTotals);
  const catData = catLabels.map((c) => catTotals[c]);
  const catColors = catLabels.map((c) => CATEGORY_COLORS[c] || '#c0c0c0');

  const catCtx = document.getElementById('categoryChart').getContext('2d');
  if (categoryChart) categoryChart.destroy();
  categoryChart = new Chart(catCtx, {
    type: 'doughnut',
    data: {
      labels: catLabels.length ? catLabels : ['No expenses'],
      datasets: [
        {
          data: catData.length ? catData : [1],
          backgroundColor: catLabels.length ? catColors : ['#e4e1f5'],
          borderWidth: 2,
          borderColor: '#fff'
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        title: { display: true, text: 'Expenses by Category', font: { size: 14, weight: 'bold' } },
        legend: { position: 'bottom' }
      }
    }
  });
}
