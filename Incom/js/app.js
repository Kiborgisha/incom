/* ==================== БАЗА ДАННЫХ (LocalStorage) ==================== */
const DB = {
  users: JSON.parse(localStorage.getItem('budget_users')) || [],
  transactions: JSON.parse(localStorage.getItem('budget_tx')) || [],
  categories: JSON.parse(localStorage.getItem('budget_cats')) || [
    { id: 1, name: 'Зарплата', type: 'income' },
    { id: 2, name: 'Перевод', type: 'income' },
    { id: 3, name: 'Еда', type: 'expense' },
    { id: 4, name: 'Транспорт', type: 'expense' },
    { id: 5, name: 'Развлечения', type: 'expense' }
  ],
  save() {
    localStorage.setItem('budget_users', JSON.stringify(this.users));
    localStorage.setItem('budget_tx', JSON.stringify(this.transactions));
    localStorage.setItem('budget_cats', JSON.stringify(this.categories));
  }
};

let currentUser = null;
let charts = {};

/* ==================== АВТОРИЗАЦИЯ ==================== */
function showAuth(mode) {
  const btnLogin = document.getElementById('btn-login');
  const btnRegister = document.getElementById('btn-register');
  const authSubmit = document.getElementById('auth-submit');
  const authForm = document.getElementById('auth-form');
  const authMsg = document.getElementById('auth-msg');
  
  btnLogin.classList.toggle('active', mode === 'login');
  btnRegister.classList.toggle('active', mode === 'register');
  authSubmit.textContent = mode === 'login' ? 'Войти' : 'Зарегистрироваться';
  authForm.dataset.mode = mode;
  authMsg.textContent = '';
}

document.getElementById('auth-form').addEventListener('submit', function(e) {
  e.preventDefault();
  const mode = this.dataset.mode || 'login';
  const name = document.getElementById('auth-name').value.trim();
  const pass = document.getElementById('auth-pass').value;
  const authMsg = document.getElementById('auth-msg');
  
  if (mode === 'register') {
    if (DB.users.find(u => u.name === name)) {
      authMsg.textContent = 'Пользователь с таким именем уже существует';
      return;
    }
    DB.users.push({ name, pass });
    DB.save();
  } else {
    const user = DB.users.find(u => u.name === name && u.pass === pass);
    if (!user) {
      authMsg.textContent = 'Неверное имя пользователя или пароль';
      return;
    }
  }
  
  currentUser = { name };
  localStorage.setItem('budget_session', name);
  initApp();
});

if (localStorage.getItem('budget_session')) {
  currentUser = { name: localStorage.getItem('budget_session') };
  initApp();
}

function logout() {
  currentUser = null;
  localStorage.removeItem('budget_session');
  location.reload();
}

/* ==================== ИНИЦИАЛИЗАЦИЯ ==================== */
function initApp() {
  document.getElementById('auth-screen').classList.add('hidden');
  document.getElementById('app-screen').classList.remove('hidden');
  document.getElementById('user-display').textContent = currentUser.name;
  populateCats();
  renderTransactions();
  updateCharts();
  setDefaultDates();
}

function setDefaultDates() {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().split('T')[0];
  const end = now.toISOString().split('T')[0];
  ['filter-start', 'filter-end', 'rep-start', 'rep-end'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = id.includes('start') ? start : end;
  });
}

/* ==================== НАВИГАЦИЯ ==================== */
function switchTab(tabName, btn) {
  document.querySelectorAll('.tab-content').forEach(s => s.classList.add('hidden'));
  document.getElementById(`tab-${tabName}`).classList.remove('hidden');
  document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  if (tabName === 'dashboard') updateCharts();
}

/* ==================== МОДАЛЬНЫЕ ОКНА ==================== */
function updateTxCatDropdown(type) {
  const txCat = document.getElementById('tx-cat');
  txCat.innerHTML = '';
  const filtered = DB.categories.filter(c => c.type === type);
  if (filtered.length === 0) {
    txCat.innerHTML = '<option value="">Нет доступных категорий</option>';
  } else {
    filtered.forEach(cat => {
      txCat.innerHTML += `<option value="${cat.id}">${cat.name}</option>`;
    });
  }
}

function openModal(modalId) {
  document.getElementById(modalId).classList.remove('hidden');
  if (modalId === 'transaction-modal') {
    document.getElementById('tx-date').value = new Date().toISOString().split('T')[0];
    updateTxCatDropdown(document.getElementById('tx-type').value);
  }
}

function closeModal(modalId) {
  const modal = document.getElementById(modalId);
  modal.classList.add('hidden');
  const form = modal.querySelector('form');
  if (form) {
    form.reset();
    const hiddenId = form.querySelector('input[type="hidden"]');
    if (hiddenId) hiddenId.value = '';
  }
}

window.addEventListener('click', function(e) {
  if (e.target.classList.contains('modal')) e.target.classList.add('hidden');
});

/* ==================== КАТЕГОРИИ ==================== */
function populateCats() {
  const filterCat = document.getElementById('filter-cat');
  const txCat = document.getElementById('tx-cat');

  [filterCat, txCat].forEach(select => {
    if (!select) return;
    select.innerHTML = '<option value="all">Все категории</option>';
    DB.categories.forEach(cat => {
      select.innerHTML += `<option value="${cat.id}">${cat.name}</option>`;
    });
  });

  const catList = document.getElementById('cat-list');
  catList.innerHTML = '';
  DB.categories.forEach(cat => {
    const li = document.createElement('li');
    li.innerHTML = `
      <span>${cat.name} <small>(${cat.type === 'income' ? 'Доход' : 'Расход'})</small></span>
      <button class="btn btn-danger btn-sm" onclick="deleteCat(${cat.id})"><i class="fa fa-trash"></i></button>
    `;
    catList.appendChild(li);
  });
}

// При смене типа операции обновляем список категорий
document.getElementById('tx-type').addEventListener('change', function() {
  updateTxCatDropdown(this.value);
});

// Создание категории (разрешаем ТОЛЬКО расходы, чтобы сохранить условие "ЗП и Перевод")
document.getElementById('cat-form').addEventListener('submit', function(e) {
  e.preventDefault();
  const name = document.getElementById('cat-name').value.trim();
  const type = 'expense'; 
  const id = Date.now();
  DB.categories.push({ id, name, type });
  DB.save();
  populateCats();
  updateTxCatDropdown(document.getElementById('tx-type').value);
  closeModal('cat-modal');
});

function deleteCat(id) {
  if (!confirm('Удалить категорию?')) return;
  DB.categories = DB.categories.filter(c => c.id !== id);
  DB.save();
  populateCats();
  updateTxCatDropdown(document.getElementById('tx-type').value);
  renderTransactions();
  updateCharts();
}

/* ==================== ТРАНЗАКЦИИ ==================== */
function getFilteredTx() {
  const start = document.getElementById('filter-start').value;
  const end = document.getElementById('filter-end').value;
  const type = document.getElementById('filter-type').value;
  const cat = document.getElementById('filter-cat').value;
  return DB.transactions.filter(t => {
    if (start && t.date < start) return false;
    if (end && t.date > end) return false;
    if (type !== 'all' && t.type !== type) return false;
    if (cat !== 'all' && t.catId != cat) return false;
    return true;
  }).sort((a, b) => b.date.localeCompare(a.date));
}

function renderTransactions() {
  const txs = getFilteredTx();
  const tbody = document.getElementById('tx-table');
  tbody.innerHTML = '';
  
  if (txs.length === 0) {
    tbody.innerHTML = '<tr><td colspan="6" style="text-align:center; color:var(--muted);">Нет операций</td></tr>';
    updateBalance();
    return;
  }

  txs.forEach(t => {
    const cat = DB.categories.find(c => c.id == t.catId);
    const catName = cat ? cat.name : '—';
    const amountClass = t.type === 'income' ? 'amount-income' : 'amount-expense';
    const sign = t.type === 'income' ? '+' : '-';
    const amount = parseFloat(t.amount).toLocaleString('ru-RU');

    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${formatDate(t.date)}</td>
      <td>${catName}</td>
      <td>${t.type === 'income' ? 'Доход' : 'Расход'}</td>
      <td class="${amountClass}">${sign}${amount} ₽</td>
      <td>${t.note || '—'}</td>
      <td>
        <button class="btn btn-outline btn-sm" onclick="editTx(${t.id})"><i class="fa fa-pen"></i></button>
        <button class="btn btn-danger btn-sm" onclick="deleteTx(${t.id})"><i class="fa fa-trash"></i></button>
      </td>
    `;
    tbody.appendChild(tr);
  });
  updateBalance();
}

function formatDate(dateStr) {
  const date = new Date(dateStr);
  return date.toLocaleDateString('ru-RU');
}

function updateBalance() {
  const balance = DB.transactions.reduce((sum, t) => 
    sum + (t.type === 'income' ? parseFloat(t.amount) : -parseFloat(t.amount)), 0);
  document.getElementById('balance').textContent = balance.toLocaleString('ru-RU') + ' ₽';
}

function applyFilters() {
  renderTransactions();
  updateCharts();
}

function editTx(id) {
  const t = DB.transactions.find(x => x.id === id);
  if (!t) return;
  document.getElementById('tx-date').value = t.date;
  document.getElementById('tx-type').value = t.type;
  updateTxCatDropdown(t.type); // Сначала обновляем список
  document.getElementById('tx-cat').value = t.catId;
  document.getElementById('tx-amount').value = t.amount;
  document.getElementById('tx-note').value = t.note || '';
  document.getElementById('tx-id').value = t.id;
  openModal('transaction-modal');
}

document.getElementById('tx-form').addEventListener('submit', function(e) {
  e.preventDefault();
  const id = document.getElementById('tx-id').value;
  const catId = parseInt(document.getElementById('tx-cat').value);

  if (!catId || isNaN(catId)) {
    alert('Пожалуйста, выберите категорию!');
    return;
  }

  const txData = {
    id: id ? parseInt(id) : Date.now(),
    date: document.getElementById('tx-date').value,
    type: document.getElementById('tx-type').value,
    catId: catId,
    amount: parseFloat(document.getElementById('tx-amount').value),
    note: document.getElementById('tx-note').value.trim()
  };

  const idx = DB.transactions.findIndex(t => t.id === txData.id);
  if (idx >= 0) DB.transactions[idx] = txData;
  else DB.transactions.push(txData);

  DB.save();
  renderTransactions();
  updateCharts();
  closeModal('transaction-modal');
});

function deleteTx(id) {
  if (!confirm('Удалить операцию?')) return;
  DB.transactions = DB.transactions.filter(t => t.id !== id);
  DB.save();
  renderTransactions();
  updateCharts();
}

/* ==================== ГРАФИКИ ==================== */
function updateCharts() {
  const txs = getFilteredTx();
  
  const expensesByCat = {};
  txs.filter(t => t.type === 'expense').forEach(t => {
    const cat = DB.categories.find(c => c.id == t.catId);
    expensesByCat[cat ? cat.name : 'Прочее'] = (expensesByCat[cat ? cat.name : 'Прочее'] || 0) + parseFloat(t.amount);
  });

  const expCtx = document.getElementById('expenseChart');
  if (expCtx && window.Chart) {
    if (charts.expense) charts.expense.destroy();
    charts.expense = new Chart(expCtx, {
      type: 'doughnut',
      data: {
        labels: Object.keys(expensesByCat),
        datasets: [{
          data: Object.values(expensesByCat),
          backgroundColor: ['#3b82f6','#ef4444','#22c55e','#f59e0b','#8b5cf6','#10b981']
        }]
      },
      options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom' } } }
    });
  }

  const inc = txs.filter(t => t.type === 'income').reduce((s,t) => s + parseFloat(t.amount), 0);
  const exp = txs.filter(t => t.type === 'expense').reduce((s,t) => s + parseFloat(t.amount), 0);
  
  const barCtx = document.getElementById('incomeExpenseChart');
  if (barCtx && window.Chart) {
    if (charts.incExp) charts.incExp.destroy();
    charts.incExp = new Chart(barCtx, {
      type: 'bar',
      data: {
        labels: ['Доходы', 'Расходы'],
        datasets: [{ label: 'Сумма', data: [inc, exp], backgroundColor: ['#22c55e','#ef4444'] }]
      },
      options: { responsive: true, maintainAspectRatio: false, scales: { y: { beginAtZero: true } }, plugins: { legend: { display: false } } }
    });
  }
}

/* ==================== ОТЧЕТЫ И ЭКСПОРТ ==================== */
function generateReport() {
  const start = document.getElementById('rep-start').value;
  const end = document.getElementById('rep-end').value;
  const txs = DB.transactions.filter(t => t.date >= start && t.date <= end).sort((a,b)=>a.date.localeCompare(b.date));
  
  let report = `ОТЧЕТ ПО БЮДЖЕТУ\nПериод: ${formatDate(start)} — ${formatDate(end)}\n${'='.repeat(50)}\n\n`;
  let totalInc=0, totalExp=0;
  txs.forEach(t => {
    const cat = DB.categories.find(c=>c.id==t.catId)?.name || '—';
    report += `${t.date} | ${t.type==='income'?'ДОХОД':'РАСХОД'} | ${cat} | ${parseFloat(t.amount).toLocaleString('ru-RU')} ₽ | ${t.note||''}\n`;
    if(t.type==='income') totalInc+=parseFloat(t.amount); else totalExp+=parseFloat(t.amount);
  });
  report += `\n${'='.repeat(50)}\nИТОГО:\nДоходы: ${totalInc.toLocaleString('ru-RU').padStart(10)} ₽\nРасходы: ${totalExp.toLocaleString('ru-RU').padStart(10)} ₽\nБаланс: ${(totalInc-totalExp).toLocaleString('ru-RU').padStart(10)} ₽`;
  document.getElementById('rep-preview').textContent = report;
  return report;
}

function exportPDF() {
  // Проверка загрузки библиотеки
  if (typeof html2pdf === 'undefined') {
    alert('Ошибка: библиотека html2pdf не загружена. Проверьте подключение в index.html');
    return;
  }

  const element = document.getElementById('rep-preview');
  
  // Сначала генерируем отчет, чтобы он отобразился в div
  generateReport();

  const opt = {
    margin:       10,
    filename:     `budget_report_${new Date().toISOString().slice(0, 10)}.pdf`,
    image:        { type: 'jpeg', quality: 0.98 },
    html2canvas:  { scale: 2, useCORS: true },
    jsPDF:        { unit: 'mm', format: 'a4', orientation: 'portrait' }
  };

  // Конвертация и скачивание
  html2pdf().set(opt).from(element).save().catch(err => {
    console.error('Ошибка генерации PDF:', err);
    alert('Не удалось создать PDF. Попробуйте обновить страницу.');
  });
}

function exportExcel() {
  const start = document.getElementById('rep-start').value;
  const end = document.getElementById('rep-end').value;
  const txs = DB.transactions.filter(t => t.date >= start && t.date <= end).map(t => ({
    'Дата': t.date, 'Тип': t.type==='income'?'Доход':'Расход',
    'Категория': DB.categories.find(c=>c.id==t.catId)?.name || '',
    'Сумма': parseFloat(t.amount), 'Комментарий': t.note||''
  }));
  const ws = XLSX.utils.json_to_sheet(txs);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Отчет');
  XLSX.writeFile(wb, `budget_report_${new Date().toISOString().slice(0,10)}.xlsx`);
}

document.addEventListener('DOMContentLoaded', () => showAuth('login'));